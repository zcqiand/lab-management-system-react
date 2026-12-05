// 接样管理（M03.F01）换接线 FlowStagePage——镜像 nextjs ReceiptList 基线语义
//（2026-12-05 接样/任务安排同形换接线批 Task 1；被测组件 = features/receipts/
// ReceiptsList 新包装，Task 2 落地）。
//
// 传输层 stub 适配（reportStagePages.dom.test 同款纪律）：
//   旧文件是真链路（installRealChain 直连 :5201），换接线后镜像 nextjs
//   TaskAssignmentCancel.dom.test 的形状语义——本仓 msw 未装，沿用 axios
//   defaults.adapter 整体替换 + afterEach 还原；**不 installRealChain、
//   不混真链路用例**——零库写、与种子漂移解耦（固定行锚用本文件自有
//   fixture，逐字保留的是断言语义不是行字面）。
//
// react 适配点（对照 nextjs 测试基建，逐条）：
//   1. next/navigation useRouter（查看详情跳转）→ react-router-dom，MemoryRouter
//      包壳即可，无需 mock；
//   2. useAuthStore.setState → AuthProvider + __testSetState 直写 authenticated 态
//      （flowStageLoadingGating.dom.test 同款形状）；
//   3. msw server + installShapeAdapters → axios adapter 路由表（见下）。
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
import { ReceiptsList } from "@/features/receipts/ReceiptsList";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import type { FlowStatus } from "@/api/endpoints/model";

// sonner 2 Toaster 在 jsdom 不渲染（无 IntersectionObserver/rAF 面）——
// UX 反馈断言走 toast spy（行为契约 = 失败必须调 toast.error 呈用户可见反馈）。
const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn() } }));

// —— fixture：本文件自有单据（零库写；行字面不照抄 nextjs msw fixture）——
let fixtures: SampleReceipt[] = [];
let createdSeq = 0;
// 失败注入（UX 反馈用例）：非 200 时对应端点回该状态码（axios 默认语义抛错）
let createStatus = 0;
let deleteStatus = 0;

function receipt(
  id: string,
  code: string,
  flowStatus: FlowStatus,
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
    flowStatus,
    flowHistory: [],
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    ...extra,
  } as SampleReceipt;
}

// —— flow 阶段顺序（与 flow-stages.ts FLOW_STAGE_ORDER 对齐，submit 前进一格）——
const STAGE_ORDER: FlowStatus[] = [
  "receiving",
  "task_assignment",
  "data_entry",
  "review",
  "approval",
  "issuance",
  "archived",
  "completed",
];

const SLUG_TO_STAGE: Record<string, FlowStatus> = {
  receiving: "receiving",
  assigning: "task_assignment",
  "data-entry": "data_entry",
  review: "review",
  approve: "approval",
  issuance: "issuance",
  archived: "archived",
};

/** stage-guard 版 act 适配（reportStagePages 同款）：单据必须停在路径 stage
 *  才动作；submit 前进一格并记 lastSubmittedBy，return/withdraw 后退一格并清人。 */
function handleAct(cfg: InternalAxiosRequestConfig): unknown {
  const m = String(cfg.url).match(/\/api\/receipts\/([a-z-]+)\/act$/);
  const stage = (m?.[1] && SLUG_TO_STAGE[m[1]]) ?? "";
  const req = JSON.parse(String(cfg.data)) as {
    action: string;
    ids: string[];
    operator?: string;
  };
  const idx = STAGE_ORDER.indexOf(stage as FlowStatus);
  if (idx < 0) {
    throw new Error(`handleAct：未知 act slug ${m?.[1] ?? "?"}`);
  }
  return req.ids.map((id) => {
    const row = fixtures.find((r) => r.id === id);
    if (!row || row.flowStatus !== stage) {
      return { id, ok: false, message: `receipt ${id} not in stage ${stage}` };
    }
    if (req.action === "submit") {
      row.flowStatus = STAGE_ORDER[idx + 1]!;
      row.lastSubmittedBy = req.operator ?? undefined;
    } else {
      row.flowStatus = STAGE_ORDER[idx - 1]!;
      row.lastSubmittedBy = undefined;
    }
    return { id, ok: true };
  });
}

/** 列表适配（reportStagePages 同款纪律）：查询参数在 cfg.params 不在 url——
 *  自定义 adapter 通道不走 buildURL 序列化，按 url query 解析读到 null →
 *  过滤失效 → 多元素假红。 */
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

// 弹窗 open 时拉四源（report-names/字典/参数/合同），错误自兜底。
// 合同与报告名称给一行真值（创建必填 contractId+categoryCode，校验面
// ReceiptFormModal handleSubmit：空则 errors 静默驻留 → waitFor 超时假红）；
// 字典/参数各 links 子路径回空 {items[]}。
const MODAL_SOURCE_ROUTES = /\/api\/(inspection-dictionary)(\/|$|\?)/;

function installAdapter(): void {
  axios.defaults.adapter = async (cfg) => {
    const url = String(cfg.url ?? "");
    const method = (cfg.method ?? "get").toLowerCase();
    if (method === "get" && /\/api\/receipts(\?|$)/.test(url)) {
      return okResp(handleList(cfg));
    }
    if (method === "post" && /\/api\/receipts\/[a-z-]+\/act$/.test(url)) {
      return okResp(handleAct(cfg));
    }
    // 新建：POST /api/receipts（react 生成函数消费侧 unwrap .data 得裸行）
    if (method === "post" && /\/api\/receipts\/?$/.test(url)) {
      if (createStatus > 0) {
        // 自定义 adapter 不走 axios settle（返回 500 响应=成功）——失败注入
        // 必须 reject 出 AxiosError 形（isAxiosError+response）
        throw Object.assign(
          new Error(`Request failed with status code ${createStatus}`),
          { isAxiosError: true, status: createStatus },
        );
      }
      const payload = JSON.parse(String(cfg.data)) as Record<string, unknown>;
      createdSeq += 1;
      const row = receipt(
        `rc-dom-new-${createdSeq}`,
        String(payload.commissionCode ?? ""),
        "receiving",
        {
          commissionCode: String(payload.commissionCode ?? ""),
        },
      );
      fixtures.push(row);
      return okResp({ ...row });
    }
    // 更新/删除：PUT|DELETE /api/receipts/{id}
    const m = url.match(/\/api\/receipts\/([^/]+)$/);
    if (m && (method === "put" || method === "delete")) {
      if (method === "delete" && deleteStatus > 0) {
        // 同上：自定义 adapter 失败注入必须 reject（不走 settle）
        throw Object.assign(
          new Error(`Request failed with status code ${deleteStatus}`),
          { isAxiosError: true, status: deleteStatus },
        );
      }
      const idx = fixtures.findIndex((r) => r.id === m[1]);
      if (idx < 0) {
        return { ...okResp({}), status: 404, statusText: "Not Found" } as AxiosResponse;
      }
      if (method === "delete") {
        fixtures.splice(idx, 1);
        return okResp({});
      }
      const payload = JSON.parse(String(cfg.data)) as Record<string, unknown>;
      fixtures[idx] = { ...fixtures[idx]!, ...payload } as SampleReceipt;
      return okResp({ ...fixtures[idx] });
    }
    if (method === "get" && /\/api\/contracts(\?|$)/.test(url)) {
      return okResp({
        items: [
          {
            id: "c-dom-1",
            contractCode: "HT-DOM-001",
            projectName: "DOM 测试项目",
            clientUnit: "DOM 委托单位",
          },
        ],
        total: 1,
      });
    }
    if (method === "get" && /\/api\/report-names(\?|$)/.test(url)) {
      return okResp({ items: [{ code: "steel", name: "钢材" }], total: 1 });
    }
    if (method === "get" && MODAL_SOURCE_ROUTES.test(url)) {
      return okResp({ items: [], total: 0 });
    }
    throw new Error(`receiptsList adapter 未覆盖的请求：${method} ${url}`);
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
        <ReceiptsList />
      </MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  cleanup();
  __testReset();
  __testSetState(AUTHED);
  installAdapter();
  createdSeq = 0;
  createStatus = 0;
  deleteStatus = 0;
  toastError.mockClear();
  fixtures = [
    receipt("rc-dom-recv-01", "RC-DOM-RECV-01", "receiving"),
    receipt("rc-dom-recv-02", "RC-DOM-RECV-02", "receiving"),
    receipt("rc-dom-asg-01", "RC-DOM-ASG-01", "task_assignment"),
  ];
});

afterEach(() => {
  cleanup();
  axios.defaults.adapter = originalAdapter;
  __testReset();
});

describe("接样管理换接线 FlowStagePage（镜像 nextjs ReceiptList）", () => {
  fnTest(
    ["M03.F01.I01", "M03.F01.I11"],
    "接样管理壳 smoke：标题 + 页容器锚 + 过滤器锚",
    async () => {
      const { container } = renderPage();
      await waitFor(() => {
        expect(screen.getByText("接样管理")).toBeTruthy();
      });
      // 页容器锚（TaskAssignmentCancel 同款容器断言）
      expect(container.querySelector('[data-fn="M03.F01.I01"]')).not.toBeNull();
      // 过滤器锚（2026-12-05 人裁批：三态过滤器挂新树行 I11，原 I06 流程历史假锚退役）
      expect(container.querySelector('[data-fn="M03.F01.I11"]')).not.toBeNull();
      // fixture 两条 receiving 行渲染
      await waitFor(() => {
        expect(screen.getByText("RC-DOM-RECV-01")).toBeTruthy();
        expect(screen.getByText("RC-DOM-RECV-02")).toBeTruthy();
      });
    },
  );

  fnTest(
    ["M03.F01.I03"],
    "toolbar 新建接样开弹窗（2026-12-05 锚位重排：新建=创建接口 I03）",
    async () => {
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("接样管理")).toBeTruthy();
      });
      const btn = screen.getByRole("button", { name: "新建接样" });
      expect(btn.getAttribute("data-fn")).toBe("M03.F01.I03");
      fireEvent.click(btn);
      await waitFor(() => {
        expect(screen.getByText("新建接样单", { selector: "h2" })).toBeTruthy();
      });
    },
  );

  fnTest(
    ["M03.F01.I04", "M03.F01.I05"],
    "行操作门：receiving 行有编辑/删除（已提交行被 stage 锁挡在主列表外；2026-12-05 锚位重排 编辑=更新 I04/删除=删除接口 I05）",
    async () => {
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("RC-DOM-RECV-01")).toBeTruthy();
      });
      const recvRow = screen.getByText("RC-DOM-RECV-01").closest("tr")!;
      const editBtn = recvRow.querySelector(
        '[data-fn="M03.F01.I04"]',
      ) as HTMLButtonElement;
      const delBtn = recvRow.querySelector(
        '[data-fn="M03.F01.I05"]',
      ) as HTMLButtonElement;
      expect(editBtn).not.toBeNull();
      expect(editBtn.textContent).toContain("编辑");
      expect(delBtn).not.toBeNull();
      expect(delBtn.textContent).toContain("删除");
      // 第二条 receiving 行同样有编辑/删除
      const recvRow2 = screen.getByText("RC-DOM-RECV-02").closest("tr")!;
      expect(recvRow2.querySelector('[data-fn="M03.F01.I04"]')).not.toBeNull();
      expect(recvRow2.querySelector('[data-fn="M03.F01.I05"]')).not.toBeNull();
      // stage 锁：主列表 fetch 恒带 flowStatus=receiving（FlowStagePage fetchStage），
      // task_assignment 行不进本页——「已提交单不可编辑/删除」由这一点 +
      // 提交穿透用例（提交后行离场）共同承接；rowActions 的「已提交」span
      // 是防御分支（镜像 nextjs 逐字），DOM 不可达不单独造状态去测。
      expect(screen.queryByText("RC-DOM-ASG-01")).toBeNull();
    },
  );

  fnTest(["M03.F01.I05"], "删除确认链：确认后行从列表消失", async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("RC-DOM-RECV-01")).toBeTruthy();
    });
    const recvRow = screen.getByText("RC-DOM-RECV-01").closest("tr")!;
    fireEvent.click(
      recvRow.querySelector('[data-fn="M03.F01.I05"]') as HTMLButtonElement,
    );
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "删除确认" })).toBeTruthy();
    });
    expect(screen.getByText(/确定删除接样「RC-DOM-RECV-01」/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "确认" }));
    await waitFor(() => {
      expect(screen.queryByText("RC-DOM-RECV-01")).toBeNull();
    });
    expect(screen.getByText("RC-DOM-RECV-02")).toBeTruthy();
  });

  fnTest(
    ["M03.F01.I01"],
    "提交穿透：receiving 行提交后流入「我提交的（可撤回）」区块",
    async () => {
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("RC-DOM-RECV-01")).toBeTruthy();
      });
      const recvRow = screen.getByText("RC-DOM-RECV-01").closest("tr")!;
      const submitBtn = Array.from(recvRow.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("提交"),
      );
      expect(submitBtn).toBeTruthy();
      fireEvent.click(submitBtn!);
      // runFlow 成功后 notice「已提交 1 条」
      await waitFor(() => {
        expect(screen.getByText("已提交 1 条")).toBeTruthy();
      });
      // 刷新后：该单据挪进「我提交的（可撤回）」区块（行带撤回按钮），
      // 主列表提交按钮随之消失
      await waitFor(() => {
        const after = screen.getByText("RC-DOM-RECV-01").closest("tr")!;
        expect(after.textContent).toContain("撤回");
      });
    },
  );

  fnTest(["M03.F01.I03"], "新建→编辑链：保存后弹窗切编辑态 + 新行入列表", async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("接样管理")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "新建接样" }));
    await waitFor(() => {
      expect(screen.getByText("新建接样单", { selector: "h2" })).toBeTruthy();
    });
    // 必填三项（ReceiptFormModal handleSubmit 校验面）：合同 + 报告名称 + 委托编号。
    // 两个 select 均以「请选择…」空值首项起头，按首项文本寻址。
    const comboboxes = await waitFor(() => {
      const boxes = screen.getAllByRole("combobox");
      expect(boxes.some((b) => b.textContent?.includes("请选择合同"))).toBe(true);
      expect(boxes.some((b) => b.textContent?.includes("请选择报告名称"))).toBe(true);
      return boxes;
    });
    const contractSelect = comboboxes.find((b) =>
      b.textContent?.includes("请选择合同"),
    ) as HTMLSelectElement;
    const categorySelect = comboboxes.find((b) =>
      b.textContent?.includes("请选择报告名称"),
    ) as HTMLSelectElement;
    fireEvent.change(contractSelect, { target: { value: "c-dom-1" } });
    fireEvent.change(categorySelect, { target: { value: "steel" } });
    const codeInput = screen.getByPlaceholderText(
      "如 WT-2024-0801-01",
    ) as HTMLInputElement;
    fireEvent.change(codeInput, { target: { value: "RC-DOM-NEW-01" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    // create 成功 → 不关弹窗、切编辑态（镜像 nextjs setEditing(created)）
    await waitFor(() => {
      expect(screen.getByText("编辑接样单", { selector: "h2" })).toBeTruthy();
    });
    await waitFor(() => {
      expect(screen.getByText("RC-DOM-NEW-01")).toBeTruthy();
    });
  });

  /** 失败路径用例共用：开新建弹窗并填满三项必填（合同/报告名称/委托编号）。 */
  async function openAndFillCreate(code: string): Promise<void> {
    fireEvent.click(screen.getByRole("button", { name: "新建接样" }));
    await waitFor(() => {
      expect(screen.getByText("新建接样单", { selector: "h2" })).toBeTruthy();
    });
    const comboboxes = await waitFor(() => {
      const boxes = screen.getAllByRole("combobox");
      expect(boxes.some((b) => b.textContent?.includes("请选择合同"))).toBe(true);
      return boxes;
    });
    fireEvent.change(
      comboboxes.find((b) => b.textContent?.includes("请选择合同")) as HTMLSelectElement,
      { target: { value: "c-dom-1" } },
    );
    fireEvent.change(
      comboboxes.find((b) =>
        b.textContent?.includes("请选择报告名称"),
      ) as HTMLSelectElement,
      { target: { value: "steel" } },
    );
    fireEvent.change(screen.getByPlaceholderText("如 WT-2024-0801-01"), {
      target: { value: code },
    });
  }

  fnTest(
    ["M03.F01.I03"],
    "保存失败反馈：创建 500 → toast 报「保存失败」+ 弹窗留新建态可重试",
    async () => {
      createStatus = 500;
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("接样管理")).toBeTruthy();
      });
      await openAndFillCreate("RC-DOM-FAIL-01");
      fireEvent.click(screen.getByRole("button", { name: "保存" }));
      // 2026-12-05 人裁 UX 缺口修复：保存失败必须有 UI 反馈（基线 try/finally
      // 无 catch → 静默）；失败后弹窗不关，留新建态可改后重试。
      // （sonner 2 Toaster 在 jsdom 不渲染，断言走 toast spy——见文件头注记）
      await waitFor(() => {
        expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/保存失败/));
      });
      expect(screen.getByText("新建接样单", { selector: "h2" })).toBeTruthy();
      expect(screen.queryByText("编辑接样单", { selector: "h2" })).toBeNull();
    },
  );

  fnTest(
    ["M03.F01.I05"],
    "删除失败反馈：DELETE 500 → toast 报「删除失败」+ 行仍在 + 确认弹窗留",
    async () => {
      deleteStatus = 500;
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("RC-DOM-RECV-01")).toBeTruthy();
      });
      const recvRow = screen.getByText("RC-DOM-RECV-01").closest("tr")!;
      fireEvent.click(
        recvRow.querySelector('[data-fn="M03.F01.I05"]') as HTMLButtonElement,
      );
      await waitFor(() => {
        expect(screen.getByRole("heading", { name: "删除确认" })).toBeTruthy();
      });
      fireEvent.click(screen.getByRole("button", { name: "确认" }));
      await waitFor(() => {
        expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/删除失败/));
      });
      expect(screen.getByText("RC-DOM-RECV-01")).toBeTruthy();
    },
  );
});
