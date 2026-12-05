// 任务安排（M03.F02）换接线 FlowStagePage——镜像 nextjs TaskAssignmentPage 基线
// 语义（2026-12-05 接样/任务安排同形换接线批 Task 3；被测组件 =
// features/task-assignment/TaskAssignmentList 新包装，Task 4 落地）。
// 断言语义母本 = nextjs tests/features/task-assignment/TaskAssignmentCancel.dom.test.tsx；
// 行字面/fixture 自有（零库写），传输层 msw → axios adapter 路由表
//（reportStagePages.dom.test 同款纪律：cfg.params 查询、act slug 映射、
// 禁 installRealChain）。
//
// react 适配点：next/navigation → MemoryRouter 包壳；useAuthStore.setState →
// AuthProvider + __testSetState。
//
// 锚位挂账（人裁项，本批逐字镜像 nextjs 现状，禁私改）：
//   - 取消任务按钮挂 M03.F02.I03（树行已废弃 2026-09-17）
//   - 三态过滤器 filterDataFn=M03.F02.I04（与树语义一致）
//
// 注意：测试标题不带 M/F/I 字面（fnReporter 正则会误吸作 functional coverage）。
import { describe, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, cleanup, fireEvent } from "@testing-library/react";
import axios from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { MemoryRouter } from "react-router-dom";
import { fnTest } from "../../fn";
import { AuthProvider, __testSetState, __testReset } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";
import { TaskAssignmentList } from "@/features/task-assignment/TaskAssignmentList";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";

// sonner 2 Toaster 在 jsdom 不渲染（无 IntersectionObserver/rAF 面）——
// UX 反馈断言走 toast spy（行为契约 = 失败必须调 toast.error 呈用户可见反馈）。
const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn() } }));

// —— fixture：本文件自有单据（零库写；行字面不照抄 nextjs msw fixture）——
let fixtures: SampleReceipt[] = [];
/** 最近一次 PUT /api/receipts/{id}/task 请求体（断言 assign-task 语义用） */
let lastTaskPut: { url: string; body: Record<string, unknown> } | null = null;
// 失败注入（UX 反馈用例）：非 0 时 PUT /task 回该状态码（axios 默认语义抛错）
let taskPutStatus = 0;

function receipt(
  id: string,
  code: string,
  extra?: Partial<SampleReceipt>,
): SampleReceipt {
  return {
    id,
    tenantId: "TENANT-001",
    commissionCode: code,
    commissionDate: "2026-12-01",
    categoryCode: "steel",
    contractId: "c-1",
    testCategory: "委托检验",
    receivedBy: "实验员",
    sampleSource: "施工送检",
    flowStatus: "task_assignment",
    flowHistory: [],
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    ...extra,
  } as SampleReceipt;
}

/** 列表适配：查询参数在 cfg.params 不在 url（自定义 adapter 通道不走
 *  buildURL 序列化——reportStagePages 首航实锤）。 */
function handleList(cfg: InternalAxiosRequestConfig): unknown {
  const p = (cfg.params ?? {}) as Record<string, unknown>;
  const flowStatus = typeof p.flowStatus === "string" ? p.flowStatus : null;
  const lastSubmittedBy =
    typeof p.lastSubmittedBy === "string" ? p.lastSubmittedBy : null;
  let items = fixtures;
  if (flowStatus) items = items.filter((r) => r.flowStatus === flowStatus);
  if (lastSubmittedBy) {
    items = items.filter((r) => r.lastSubmittedBy === lastSubmittedBy);
  }
  return { items: items.map((r) => ({ ...r })), total: items.length };
}

const okResp = (body: unknown): AxiosResponse =>
  ({
    data: body,
    status: 200,
    statusText: "OK",
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  }) as AxiosResponse;

const originalAdapter = axios.defaults.adapter;

function installAdapter(): void {
  axios.defaults.adapter = async (cfg) => {
    const url = String(cfg.url ?? "");
    const method = (cfg.method ?? "get").toLowerCase();
    if (method === "get" && /\/api\/receipts(\?|$)/.test(url)) {
      return okResp(handleList(cfg));
    }
    // 任务字段专用端点：PUT /api/receipts/{id}/task（契约 UpdateSampleReceiptRequest
    // 不含 assignee* 字段——镜像 nextjs cancelAssignment/handleSave 注记）
    const m = url.match(/\/api\/receipts\/([^/]+)\/task$/);
    if (m && method === "put") {
      const body = JSON.parse(String(cfg.data)) as Record<string, unknown>;
      lastTaskPut = { url, body };
      if (taskPutStatus > 0) {
        // 自定义 adapter 不走 axios settle（返回 500 响应=成功）——失败注入
        // 必须 reject 出 AxiosError 形（isAxiosError+status）
        throw Object.assign(
          new Error(`Request failed with status code ${taskPutStatus}`),
          { isAxiosError: true, status: taskPutStatus },
        );
      }
      const idx = fixtures.findIndex((r) => r.id === m[1]);
      if (idx >= 0) {
        fixtures[idx] = {
          ...fixtures[idx]!,
          assigneeName:
            typeof body.assigneeName === "string" ? body.assigneeName : undefined,
          assigneeId: typeof body.assigneeId === "string" ? body.assigneeId : undefined,
          plannedTestDate:
            typeof body.plannedTestDate === "string" ? body.plannedTestDate : undefined,
        } as SampleReceipt;
        return okResp({ ...fixtures[idx] });
      }
      return { ...okResp({}), status: 404, statusText: "Not Found" } as AxiosResponse;
    }
    throw new Error(`taskAssignmentList adapter 未覆盖的请求：${method} ${url}`);
  };
}

const AUTHED: AuthState = {
  kind: "authenticated",
  value: {
    kind: "authenticated",
    user: { id: "u-admin", username: "labadmin", displayName: "实验室管理员" },
    tenant: { tenantId: "t-1", code: "ACME", name: "甲公司", roleIds: [] },
    permissions: [],
    tokenExpiresAt: Date.now() + 60 * 60 * 1000,
  },
};

/** react 渲染壳（AuthProvider + MemoryRouter）。 */
function renderPage() {
  return render(
    <AuthProvider>
      <MemoryRouter>
        <TaskAssignmentList />
      </MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  cleanup();
  __testReset();
  __testSetState(AUTHED);
  installAdapter();
  lastTaskPut = null;
  taskPutStatus = 0;
  toastError.mockClear();
  fixtures = [
    receipt("rc-dom-asg-01", "RC-DOM-TA-ASG-01", {
      assigneeName: "张三",
      assigneeId: "u-张三",
      plannedTestDate: "2026-07-15",
    }),
    receipt("rc-dom-new-01", "RC-DOM-TA-NEW-01"),
  ];
});

afterEach(() => {
  cleanup();
  axios.defaults.adapter = originalAdapter;
  __testReset();
});

describe("任务安排换接线 FlowStagePage（镜像 nextjs TaskAssignmentPage）", () => {
  fnTest(
    ["M03.F02.I01", "M03.F02.I04"],
    "任务安排页锚点存在：容器 + 三态过滤器 + extraColumns 表头",
    async () => {
      const { container } = renderPage();
      await waitFor(() => {
        expect(screen.getByText("任务安排")).toBeTruthy();
      });
      // 页容器锚
      expect(container.querySelector('[data-fn="M03.F02.I01"]')).not.toBeNull();
      // 三态过滤器锚
      expect(container.querySelector('[data-fn="M03.F02.I04"]')).not.toBeNull();
      // extraColumns 表头（检测人员/计划检测日期）
      expect(screen.getByText("检测人员")).toBeTruthy();
      expect(screen.getByText("计划检测日期")).toBeTruthy();
      // 行渲染：已安排行带人员与日期，未安排行「待安排」占位
      await waitFor(() => {
        expect(screen.getByText("RC-DOM-TA-ASG-01")).toBeTruthy();
      });
      const asgRow = screen.getByText("RC-DOM-TA-ASG-01").closest("tr")!;
      expect(asgRow.textContent).toContain("张三");
      expect(asgRow.textContent).toContain("2026-07-15");
      const newRow = screen.getByText("RC-DOM-TA-NEW-01").closest("tr")!;
      expect(newRow.textContent).toContain("待安排");
    },
  );

  fnTest(
    ["M03.F02.I03"],
    "取消任务：已安排行点取消 → PUT 清空 assignee → 行回未安排态",
    async () => {
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("RC-DOM-TA-ASG-01")).toBeTruthy();
      });
      const asgRow = screen.getByText("RC-DOM-TA-ASG-01").closest("tr")!;
      const cancelBtn = asgRow.querySelector(
        '[data-fn="M03.F02.I03"]',
      ) as HTMLButtonElement;
      expect(cancelBtn).not.toBeNull();
      expect(cancelBtn.textContent).toContain("取消任务");
      // 未安排行不渲染取消任务
      const newRow = screen.getByText("RC-DOM-TA-NEW-01").closest("tr")!;
      expect(newRow.querySelector('[data-fn="M03.F02.I03"]')).toBeNull();
      fireEvent.click(cancelBtn);
      // 直动作（无确认弹窗，镜像 nextjs cancelAssignment）：PUT body 仅 {assigneeName:""}
      await waitFor(() => {
        expect(lastTaskPut).not.toBeNull();
      });
      expect(lastTaskPut!.url).toContain("/api/receipts/rc-dom-asg-01/task");
      expect(lastTaskPut!.body.assigneeName).toBe("");
      expect(lastTaskPut!.body.plannedTestDate).toBeUndefined();
      // 刷新后：取消任务按钮消失、人员列回「待安排」占位（2026-12-05 人裁：
      // 回退链 `||` 兜空串——取消后 assigneeName="" 非.nullish，?? 不触发回退
      // 致单元格空白的基线缺陷两仓同批修正，断言占位文案回归）。
      await waitFor(() => {
        const after = screen.getByText("RC-DOM-TA-ASG-01").closest("tr")!;
        expect(after.textContent).not.toContain("张三");
        expect(after.textContent).toContain("待安排");
        expect(after.querySelector('[data-fn="M03.F02.I03"]')).toBeNull();
      });
    },
  );

  fnTest(
    ["M03.F02.I01"],
    "安排链：未安排行安排 → 表单保存 → PUT 写入人员与计划日期",
    async () => {
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("RC-DOM-TA-NEW-01")).toBeTruthy();
      });
      const newRow = screen.getByText("RC-DOM-TA-NEW-01").closest("tr")!;
      const assignBtn = newRow.querySelector(
        '[data-fn="M03.F02.I01"]',
      ) as HTMLButtonElement;
      expect(assignBtn).not.toBeNull();
      expect(assignBtn.textContent).toContain("安排");
      fireEvent.click(assignBtn);
      // ConfirmModal 表单（ReactNode message）：标题带单据编号
      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: /任务安排 — RC-DOM-TA-NEW-01/ }),
        ).toBeTruthy();
      });
      const nameInput = screen.getByPlaceholderText("如：张三") as HTMLInputElement;
      fireEvent.change(nameInput, { target: { value: "张三" } });
      // 计划检测日期默认今天（openAssign 缺省值）
      const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
      expect(dateInput).not.toBeNull();
      expect(dateInput.value).toBe(new Date().toISOString().split("T")[0]);
      fireEvent.click(screen.getByRole("button", { name: "保存" }));
      await waitFor(() => {
        expect(lastTaskPut).not.toBeNull();
      });
      expect(lastTaskPut!.url).toContain("/api/receipts/rc-dom-new-01/task");
      expect(lastTaskPut!.body.assigneeName).toBe("张三");
      expect(lastTaskPut!.body.assigneeId).toBe("u-张三");
      // 保存成功 → 弹窗关 + 行出现检测人员 + 取消任务按钮出现
      await waitFor(() => {
        const after = screen.getByText("RC-DOM-TA-NEW-01").closest("tr")!;
        expect(after.textContent).toContain("张三");
        expect(after.querySelector('[data-fn="M03.F02.I03"]')).not.toBeNull();
      });
      expect(
        screen.queryByRole("heading", { name: /任务安排 — RC-DOM-TA-NEW-01/ }),
      ).toBeNull();
    },
  );

  fnTest(
    ["M03.F02.I03"],
    "取消失败反馈：PUT 500 → toast 报「取消失败」+ 行保持已安排态",
    async () => {
      taskPutStatus = 500;
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("RC-DOM-TA-ASG-01")).toBeTruthy();
      });
      const asgRow = screen.getByText("RC-DOM-TA-ASG-01").closest("tr")!;
      fireEvent.click(
        asgRow.querySelector('[data-fn="M03.F02.I03"]') as HTMLButtonElement,
      );
      // 2026-12-05 人裁 UX 缺口修复：直动作失败必须有 UI 反馈（基线无 catch
      // → 静默）；失败后行不动（人员仍在 + 取消按钮仍在，可重试）。
      // （sonner 2 Toaster 在 jsdom 不渲染，断言走 toast spy——见文件头注记）
      await waitFor(() => {
        expect(toastError).toHaveBeenCalledWith(
          expect.stringMatching(/取消失败/),
        );
      });
      const after = screen.getByText("RC-DOM-TA-ASG-01").closest("tr")!;
      expect(after.textContent).toContain("张三");
      expect(after.querySelector('[data-fn="M03.F02.I03"]')).not.toBeNull();
    },
  );
});
