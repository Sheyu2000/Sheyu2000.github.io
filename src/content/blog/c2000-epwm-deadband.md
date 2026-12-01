---
title: 'C2000 ePWM 死区配置：手册里没画出来的那几段时序'
description: '死区子模块在信号链的哪个位置、为什么写了 RED/FED 却不生效、互补输出该怎么接，以及 ADC 触发点该放在哪。'
pubDate: 2026-10-22
tags: ['C2000', 'ePWM', '嵌入式']
---

刚开始用 C2000 的 ePWM 时，我把死区当成一个"填两个数字就行"的模块。直到有一次上下管直通炸了驱动电阻，才回去把手册的 DB 那一章逐字读完。这篇记录一下真正影响行为的几个细节。

## 信号链的位置决定了一切

ePWM 子模块的执行顺序是固定的：

```
TB（时基） → CC（比较） → AQ（动作限定） → DB（死区） → PC（斩波） → TZ（故障封波） → GPIO
```

记住这个顺序比记住任何一个寄存器位都有用，因为它直接推出两条结论。

**第一条：AQ 只该生成 A 路。** 很多人习惯在 AQ 里给 EPWMxA 和 EPWMxB 都配置互补动作，然后再开死区——结果是死区逻辑作用在已经被 AQ 拉成互补的两路信号上，边沿互相错位，输出波形会变得莫名其妙。正确做法是 AQ 只管 A 路，B 路由 DB 子模块从 A 路延迟并取反得到。

**第二条：TZ 在 DB 之后。** 所以故障封波不受死区影响，能立刻把两路同时拉到安全电平。这也是为什么过流保护一定要走 TZ，而不是在软件里改 AQ 配置——软件路径要等下一个周期，TZ 是组合逻辑，当拍就生效。

## 为什么写了 RED/FED 却不生效

死区计数器是**影子寄存器**。`EPWM_setRisingEdgeDelayCount()` 写进去的值要等到装载事件才真正生效，装载点由 `DBCTL[LOADREDMODE]` 决定，通常是 CTR=ZERO 或 CTR=PRD。

初始化阶段有个坑：如果 PWM 还没启动、时基没在跑，装载事件永远不会发生，写进去的值就悬在影子里。所以配置顺序应该是先配死区、再启动时基，或者干脆在 `DBCTL` 里先做一次强制装载。

```c
// 典型初始化顺序：时钟 → GPIO → 时基 → 比较 → 动作 → 死区 → 启动
EPWM_setDeadBandDelayMode(base, EPWM_DB_RED, true);
EPWM_setDeadBandDelayMode(base, EPWM_DB_FED, true);
EPWM_setDeadBandDelayPolarity(base, EPWM_DB_RED, EPWM_DB_POLARITY_ACTIVE_HIGH);
EPWM_setDeadBandDelayPolarity(base, EPWM_DB_FED, EPWM_DB_POLARITY_ACTIVE_LOW);

// 死区时间以 TBCLK 计数为单位
const uint16_t deadband_ticks = 60;   // 例如 100 MHz TBCLK → 600 ns
EPWM_setRisingEdgeDelayCount(base, deadband_ticks);
EPWM_setFallingEdgeDelayCount(base, deadband_ticks);

// 关键：让写入立刻生效，别等影子装载
EPWM_forceDeadBandDelayModeReload(base);
```

`EPWM_forceDeadBandDelayModeReload()` 这一句经常被漏掉，症状是"代码明明写了死区，示波器上看边沿还是贴在一起"。

## 死区时间的账要算两遍

功率管关断有拖尾，开通快得多。所以 RED 和 FED 通常不该取同一个值：

- **RED（开通延迟）**要覆盖对管的**关断时间 + 驱动传输延迟**，取大一些
- **FED（关断延迟）**可以取小，但也不能小到让体二极管导通太久，否则损耗和 EMI 都变差

我一般先按"对管关断时间 × 1.5 + 驱动延迟"估一个保守值跑通，再在满载、最低温、最高温三个点上用示波器看漏源电压的过冲来收紧。注意死区不是越大越安全——大死区在轻载时会让电感电流反向续流，输出电压纹波变差。

另一个容易忽略的点：**TBCLK 分频会改死区分辨率**。如果你为了拉长 PWM 周期把 HSPCLKDIV 调大了，同样的 `deadband_ticks` 对应的实际时间会跟着变，改分频之后必须回头重算。

## ADC 触发点：采样时刻决定环路质量

电感电流的采样值取决于你在开关周期的哪个点去采。对 Buck 来说，采样点放在**上管导通的中间时刻**拿到的是电流上升段的中点，最接近周期平均值；放在下管导通中点则会采到续流段。

```c
// 在 CTR = CMPA 时触发 ADC，即上管导通的中点附近
EPWM_setADCTriggerSource(base, EPWM_SOC_A, EPWM_SOC_TBCTR_U_CMPA);
EPWM_setADCTriggerEventPrescale(base, EPWM_SOC_A, 1);
EPWM_enableADCTrigger(base, EPWM_SOC_A);
```

如果拓扑决定了必须在下管段采样（比如用低边分流电阻测电流），那就得接受这个采样值和真实平均电流之间有一个与占空比相关的偏移，在软件里做补偿，否则环路增益会随工作点漂移。

还有一个细节：**ADC 触发到结果可用之间有延迟**。C2000 的 ADC 转换时间是固定的若干 SYSCLK，加上中断响应和 CLA 搬数，从采样到控制量更新通常跨了 1~1.5 个开关周期。这个延迟在相位上是实打实的损失，算补偿器的时候不能假装它不存在。

## 相位同步与移相

多相 Buck 需要各相错开固定角度。做法是让 EPWM1 作为主模块，其余模块 `SYNCOSEL` 选 `EPWM1SYNCOUT`，相位值写进 `TBPHS`：

```c
EPWM_setSyncInPulseSource(base, EPWM_SYNC_IN_PULSE_SRC_SYNCOUT_EPWM1);
EPWM_setPhaseShift(base, (uint16_t)(period_ticks / phases));
EPWM_enablePhaseShiftLoad(base);
```

`EPWM_enablePhaseShiftLoad()` 同样有影子装载的语义，只在同步事件到来时才把 `TBPHS` 装进计数器。多相系统里如果某一相的相位值没生效，表现是两相完全同相、输入电容纹波电流突然变大——这个问题在示波器上看单相波形是发现不了的，必须同时看两相的驱动信号。

## 小结

按重要性排序：

1. 记住信号链顺序，AQ 只管 A 路，TZ 在最后
2. 死区计数器是影子的，初始化要主动触发装载
3. RED 和 FED 分开算，改 TBCLK 分频后重算
4. 采样点位置决定电流环增益，跨周期延迟要计入相位
5. 多相系统的相位装载也走影子机制

这几条都是踩过坑才记住的，手册上其实都写了，只是分散在三个不同的章节里。
