// flow-pipeline 基础件测试（node 档纯函数）：阶段序 / ACT_BY_STAGE 表 /
// detailLabels 显示标签函数。
// 照搬 nextjs 同名特性面（2026-12-04 数据录入整页对齐批 Task 1）。
// 注意：测试标题不带 M/F/I 字面（fnReporter 正则会误吸作 functional coverage）。
import { describe, expect, it } from "vitest";

import type { InspectionParameter, InspectionStandard } from "@/api/endpoints/model";
import {
  receiptsActFlowDataEntry,
  receiptsActFlowReceiving,
} from "@/api/endpoints/receipts/receipts";
import { paramLabel, standardLabels } from "@/features/receipts/detailLabels";
import {
  ACT_BY_STAGE,
  FLOW_STAGE_LABELS,
  FLOW_STAGE_ORDER,
} from "@/features/flow-pipeline/flow-stages";

describe("flow-stages 阶段常量", () => {
  it("阶段顺序八阶段逐位钉死（前进=提交 后退=退回）", () => {
    expect(FLOW_STAGE_ORDER).toEqual([
      "receiving",
      "task_assignment",
      "data_entry",
      "review",
      "approval",
      "issuance",
      "archived",
      "completed",
    ]);
  });

  it("ACT_BY_STAGE 键集恰为八阶段减 completed 终态，值均非空函数", () => {
    expect(Object.keys(ACT_BY_STAGE).sort()).toEqual(
      FLOW_STAGE_ORDER.filter((s) => s !== "completed").sort(),
    );
    for (const fn of Object.values(ACT_BY_STAGE)) {
      expect(typeof fn).toBe("function");
    }
  });

  it("ACT_BY_STAGE 值即生成函数原样入表（toBe 直钉，unwrap 放消费侧）", () => {
    expect(ACT_BY_STAGE.data_entry).toBe(receiptsActFlowDataEntry);
    expect(ACT_BY_STAGE.receiving).toBe(receiptsActFlowReceiving);
  });

  it("FLOW_STAGE_LABELS 经 lib/flow-labels re-export 可用（labels SSOT 不搬家）", () => {
    expect(FLOW_STAGE_LABELS.receiving).toBe("接样中");
    expect(FLOW_STAGE_LABELS.completed).toBe("已归档");
  });
});

describe("detailLabels 显示标签", () => {
  // fixture：非键位（sourceType/sortOrder/时间戳）填假值即可——被测函数只读
  // code/name/unit 三键，契约完整形状仅为过 L3 类型门。
  const parameters: InspectionParameter[] = [
    {
      code: "IP-0086",
      name: "屈服强度",
      unit: "MPa",
      sourceType: "official",
      sortOrder: 1,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    {
      code: "IP-0001",
      name: "延伸率",
      sourceType: "official",
      sortOrder: 2,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
  ];

  it("paramLabel 已知 code 显示名称（带单位）", () => {
    expect(paramLabel("IP-0086", parameters)).toBe("屈服强度(MPa)");
  });

  it("paramLabel unit 为空只显示名称不带空括号", () => {
    expect(paramLabel("IP-0001", parameters)).toBe("延伸率");
  });

  it("paramLabel 未知 code 回退显示 code 本身；空 code 显示占位", () => {
    expect(paramLabel("IP-9999", parameters)).toBe("IP-9999");
    expect(paramLabel(undefined, parameters)).toBe("—");
  });

  it("standardLabels 渲染 code + 中文标准名逗号串", () => {
    const standards: InspectionStandard[] = [
      {
        code: "GB/T 1499.2-2024",
        name: "热轧带肋钢筋",
        status: "active",
        sortOrder: 1,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ];
    expect(standardLabels(["GB/T 1499.2-2024"], standards)).toBe(
      "GB/T 1499.2-2024 热轧带肋钢筋",
    );
  });

  it("standardLabels 空/缺省显示占位", () => {
    expect(standardLabels([], [])).toBe("—");
    expect(standardLabels(undefined, [])).toBe("—");
  });
});
