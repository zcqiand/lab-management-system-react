// @impl M03.F05.I01 — 流程管线阶段常量（书源锚）
// 流程管线 UI 常量（M03）——TSOT 清理后实体类型只认 orval 生成物
// （src/api/endpoints/model/）。FLOW_STAGE_ORDER 是纯 UI 常量（顺序），
// 契约里没有，落在消费最集中的 flow-pipeline 特性目录；阶段值类型用
// orval 的 FlowStatus。
// react 适配：labels SSOT 在 lib/flow-labels（既有页面在用，零搬家），
// 此处 re-export 对齐 nextjs 单文件形状。
import type { AxiosResponse } from "axios";
import type {
  FlowActionRequest,
  FlowActionResult,
  FlowStatus,
} from "@/api/endpoints/model";
import { receiptsActFlowApprove } from "@/api/endpoints/receipts/receipts";
import { receiptsActFlowArchived } from "@/api/endpoints/receipts/receipts";
import { receiptsActFlowAssigning } from "@/api/endpoints/receipts/receipts";
import { receiptsActFlowDataEntry } from "@/api/endpoints/receipts/receipts";
import { receiptsActFlowIssuance } from "@/api/endpoints/receipts/receipts";
import { receiptsActFlowReceiving } from "@/api/endpoints/receipts/receipts";
import { receiptsActFlowReview } from "@/api/endpoints/receipts/receipts";

export { FLOW_STAGE_LABELS, flowStageLabel } from "@/lib/flow-labels";

/** 流程阶段顺序（前进 = 提交，后退 = 退回/撤回） */
export const FLOW_STAGE_ORDER: FlowStatus[] = [
  "receiving",
  "task_assignment",
  "data_entry",
  "review",
  "approval",
  "issuance",
  "archived",
  "completed",
];

// react 适配（定型决策）：nextjs 版 ActFn 返回 `Promise<FlowActionResult[]>`，
// react 生成函数原签名是 axios 包装 `Promise<AxiosResponse<FlowActionResult[]>>`
// ——生成函数原样入表，unwrap `.data` 放消费侧 runFlow（Task 2），本文件不包壳。
/** 7 阶段 act 端点生成函数签名（body/response 与契约 FlowActionRequest/FlowActionResult 对齐） */
type ActFn = (body: FlowActionRequest) => Promise<AxiosResponse<FlowActionResult[]>>;

/**
 * 页面 stage（FlowStatus）→ 对应的 7 阶段 act 端点生成函数
 * （7 阶段全 act 模式，ADR-0035；后端按路径 stage 做 stage-guard——
 * 单据必须停在该阶段才能 submit/return）。completed 是终态展示值，无 act 端点。
 */
export const ACT_BY_STAGE: Record<Exclude<FlowStatus, "completed">, ActFn> = {
  receiving: receiptsActFlowReceiving,
  task_assignment: receiptsActFlowAssigning,
  data_entry: receiptsActFlowDataEntry,
  review: receiptsActFlowReview,
  approval: receiptsActFlowApprove,
  issuance: receiptsActFlowIssuance,
  archived: receiptsActFlowArchived,
};
