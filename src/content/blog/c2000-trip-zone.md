---
title: 'TZ 故障封波：把过流保护做到当拍生效'
description: 'OST 和 CBC 该选哪个、TZ 为什么在信号链末端、CMPSS 怎么接进来做逐周期限流，以及上电后 PWM 出不来的最常见原因。'
pubDate: 2026-11-18
tags: ['C2000', 'ePWM', '保护']
---

软件限流和硬件封波不是一回事。

过流到炸管的时间尺度常常是几微秒。软件从检测到响应，最快要等下一个中断，在 50 kHz 开关频率下就是 20 μs —— 这期间电流已经涨到失控了。TZ（Trip Zone）是组合逻辑，触发后**当拍**把输出拉到安全电平，中间不经过程序。

所以做过流的正确姿势是：硬件 TZ 兜底，软件限流做正常工作区的调节，两者都要有。

## TZ 在信号链的末端，这是它的价值

ePWM 的信号链是：

```
TB → CC → AQ → DB → PC → TZ → GPIO
```

TZ 排在死区之后、输出之前的最后一级。这意味着两件事：

**第一，它绕过死区。** 不管死区配了多大的 RED/FED，TZ 一来立刻把两路同时拉低，不会出现"等死区计数器走完再关断"的情况。

**第二，它不受 AQ 和 DB 的任何配置影响。** 无论你前面怎么配，最后的输出一定会被 TZ 覆盖。这是故障保护该有的语义。

## OST 与 CBC：选错会导致"故障后起不来"或"反复重启"

TZ 有两种响应模式，行为差别很大：

| | OST（One-Shot） | CBC（Cycle-By-Cycle） |
|---|---|---|
| 触发后 | 锁存，输出保持封波状态 | 当前周期封波 |
| 恢复 | 必须软件清 `TZCLR` | 下一个 `CTR = ZERO` 自动恢复 |
| 适用 | 短路、硬件损坏、需要人工确认的故障 | 过流限幅、可自恢复的工况 |

选错的两种典型后果：

- **该用 CBC 却用了 OST**：过流一次之后 PWM 永久关闭，设备"死机"，必须断电重启。
- **该用 OST 却用了 CBC**：严重故障下每个周期都在"封波—恢复—再封波"之间循环，看起来像间歇工作，实际功率器件在反复承受冲击。

我的做法是两级：CMPSS 的比较器输出接 CBC 做过流限幅（正常工作区），另一路比较器接到 OST 做短路保护（阈值高一截，动作后锁死）。

## 配置

```c
// 1. TZ 引脚复用（以 TZ1 为例）
GPIO_setPinConfig(GPIO_0_EPWM1TZ1);

// 2. 选择用哪个 TZ 信号，以及用 OST 还是 CBC
// TZ1 走 CBC，TZ2 走 OST
EPWM_enableTripZoneSignals(base, EPWM_TZ_SIGNAL_CBC1 | EPWM_TZ_SIGNAL_OSHT2);

// 3. 触发后的输出动作：强制低（对大多数栅极驱动器是安全态）
EPWM_setTripZoneAction(base, EPWM_TZ_ACTION_EVENT_TZA, EPWM_TZ_ACTION_LOW);
EPWM_setTripZoneAction(base, EPWM_TZ_ACTION_EVENT_TZB, EPWM_TZ_ACTION_LOW);

// 4. 需要报警就开中断
EPWM_enableTripZoneInterrupt(base, EPWM_TZ_INTERRUPT_OST);
```

**第 3 步绝对不能省。** `TZCTL` 的复位默认值对应的动作通常是强制高阻，而不是强制低 —— 高阻状态下栅极驱动器的输入悬空，行为取决于驱动器自己有没有下拉，这绝对不能靠猜。上电初始化时显式写一遍，成本为零。

具体复位值以你手上的手册为准，但"必须显式配置"这条结论不变。

## CMPSS：让比较器直接封波

纯靠 TZ 引脚需要外部比较器。C2000 片内已经有 CMPSS（模拟比较器子系统），可以把"电流采样 → 比较 → 封波"整条路做进芯片，全程不经 CPU：

```
分流电阻 → CMPSS 正端
DAC 阈值 → CMPSS 负端
CMPSS 输出 → ePWM 的 DC 子模块 → TZ 动作
```

配置的关键在数字比较子模块（DC）：要选对输入源，并指定用 `DCAEVT1` 还是 `DCAEVT2` —— 前者通常挂 CBC，后者挂 OST，这样可以一路阈值做限流、一路做保护。

```c
// 比较器输出接到 EPWM 的 DC 子模块
EPWM_selectDigitalCompareTripInput(base, EPWM_DC_TRIP_TRIPIN4, EPWM_DC_TYPE_DCAH);
EPWM_setTripZoneDigitalCompareEventCondition(base, EPWM_TZ_DC_OUTPUT_A1,
                                             EPWM_TZ_EVENT_DCXH_HIGH);
EPWM_enableDigitalCompareTripCombinationInput(base,
    EPWM_DC_COMBINATIONAL_TRIPIN4, EPWM_DC_TYPE_DCAH);
```

## 消隐窗口：不该被忽略的一环

开关瞬间，采样点上一定有振铃和尖峰。如果比较器在开关沿附近动作，会出现"每次开通都误触发"的现象——表现出来是占空比被莫名限死。

DC 子模块提供消隐（blanking）窗口：触发沿之后的一段时间内屏蔽比较结果。

```c
EPWM_enableDigitalCompareBlankingWindow(base);
EPWM_setDigitalCompareBlankingWindow(base, 0, 200);  // 200 TBCLK
```

窗口要盖住振铃持续的时间，但又不能长到把真正的过流也屏蔽掉。这个值只能实测：把电流探头夹上，看开关沿的振铃宽度，再留 30% 余量。

## 四个最容易踩的坑

**1. PWM 出不来的第一种可能：TZ 引脚悬空。**

引脚内部上拉如果不确定、或者外部电路没有确定电平，TZ 会被噪声反复触发。症状是示波器上偶尔丢波，或者干脆一路都没有。先量一下 TZ 引脚的电平。

**2. OST 之后忘了清标志。**

`EPWM_clearTripZoneFlag()` 没调用，`TZFLG[OST]` 一直是 1，PWM 永远不出。这个现象和"程序跑飞了"长得一模一样，排查时先看这个寄存器。

**3. 只封波不报警。**

不开 `TZEINT` 的话，故障发生时系统安静地停止输出，日志里什么都没有。现场设备偶发停机、查不到原因，八成是这个。

**4. 用软件清 CBC 的意图去配了 OST。**

CBC 模式的清除是硬件自动完成的，如果你在中断里手动清 `TZFLG[CBC]`，反而可能打乱周期行为。CBC 只需要读标志，不需要写。

## 一句总结

TZ 的价值在于**确定性**：从信号有效到输出封波的时间是数据手册里给出的固定值，不依赖中断响应、不依赖代码路径。

凡是"不能等软件反应过来"的保护，都该走这条路。软件只负责记录、报警和决定什么时候允许恢复。
