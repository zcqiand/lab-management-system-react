import { describe, expect, beforeEach, it } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import type { ComponentType } from "react";
import { fnTest } from "../../fn";
import { installRealChain, SEED } from "../../helpers/real-chain";
import { CategoryDictList } from "@/features/dicts/CategoryDictList";
import ModelsPage from "@/pages/ModelsPage";
import SpecificationsPage from "@/pages/SpecificationsPage";
import GradesPage from "@/pages/GradesPage";
import BrandsPage from "@/pages/BrandsPage";

/**
 * M04.F06-F09 型号/规格/等级/牌号维护 4 页 smoke —— 真链路（
 * 直连真 nextjs :5201，msw 已拆）。
 *
 * GET /api/catalog/{models,specs,grades,brands} 与 /api/inspection/objects 均为
 * DB 参照路由（lab_test 库，Batch1 接真库），返回 {items,page,pageSize,total} +
 * id=code 补列——零适配直连。断言锚 shared 种子：左侧树渲染真实检测项目名，
 * OBJ-SP01-P2（钢筋）下渲染种子牌号/型号行。本批用例只开弹窗不落写，
 * 拖拽排序（dnd-kit）不在 jsdom 冒烟范围。
 */

const P2 = SEED.inspectionObjects.find((o) => o.code === "OBJ-SP01-P2")!;
/** OBJ-SP01-P2 的种子牌号名（字典序首个，固定 id 锚） */
const P2_BRAND_NAME = SEED.inspectionBrands
  .filter((b) => b.inspection_object_code === P2.code)
  .map((b) => b.name)
  .sort()[0]!;

beforeEach(() => {
  installRealChain();
});

describe("M04.F06-F09 码表维护 4 页", () => {
  /** 等左侧检测项目树真实加载（真库 inspection_objects 渲染出可选节点）。
   *  B6 加载态：整页 PageLoading 门控后，树随首屏数据一起出现 → 放宽 waitFor 窗口。 */
  async function waitForTree() {
    await waitFor(
      () => {
        const nodes = document.querySelectorAll("aside ul li button");
        expect(nodes.length).toBeGreaterThan(0);
      },
      { timeout: 30_000 },
    );
  }

  /** 点左侧树「钢筋（含焊接与机械连接）」节点，等右侧列表行渲染。
   *  B6 加载态：树与列表随门控一起出现，节点查找进 waitFor 轮询（真链路
   *  下标题/树/行的提交与断言之间有响应乱序窗口，锚不变）。
   *  5.74 收口实证的点击空打竞态：树首现与选中变化 refetch 的 PageLoading
   *  重门控之间有毫秒级瞬窗，waitFor 在瞬窗里拿到的按钮随树卸载成游离
   *  节点——fireEvent 打在游离节点上，React 根委托收不到，选中原地不动
   *  （真浏览器用户点不到瞬窗里的按钮，非组件 bug，测试侧吸收）。修法：
   *  点击进轮询并验效——每轮看「钢筋」是否已带 active 态（bg-blue-50），
   *  没带就（重）点，点生效才放行走行断言。 */
  async function selectRebarAndAwaitRows() {
    await waitFor(
      () => {
        const btn = [...document.querySelectorAll("aside ul li button")].find((b) =>
          b.textContent?.includes("钢筋"),
        );
        expect(btn).toBeTruthy();
        if (!btn?.className.includes("bg-blue-50")) {
          fireEvent.click(btn as HTMLElement);
        }
        const active = [...document.querySelectorAll("aside ul li button")].some(
          (b) => b.className.includes("bg-blue-50") && b.textContent?.includes("钢筋"),
        );
        expect(active).toBe(true);
      },
      { timeout: 60_000 },
    );
    await waitFor(
      () => {
        expect(screen.getAllByRole("button", { name: "删除" }).length).toBeGreaterThan(0);
      },
      { timeout: 45_000 },
    );
  }

  /** 行内「删除」按钮点击验效：重门控瞬窗里 selectRebarAndAwaitRows 放行后的
   *  二次 getAllByRole（waitFor 之外）拿到的按钮可能随列表 refetch 卸载成
   *  游离节点——fireEvent 打在游离节点上 React 根委托收不到，确认弹窗原地
   *  不开（真浏览器用户点不到瞬窗里的按钮，非组件 bug，测试侧吸收）。修法
   *  同 selectRebarAndAwaitRows 的验效点击：按钮获取、点击、弹窗 h3 验效
   *  进同一轮询，弹窗出现才算点击生效；弹窗已开则不重复点。 */
  async function clickDeleteAndAwaitDialog() {
    await waitFor(
      () => {
        const delBtn = screen.queryAllByRole("button", { name: "删除" })[0];
        if (document.querySelector("h3")?.textContent !== "删除确认") {
          expect(delBtn).toBeTruthy();
          fireEvent.click(delBtn as HTMLElement);
        }
        expect(document.querySelector("h3")?.textContent).toBe("删除确认");
      },
      { timeout: 45_000 },
    );
  }

  fnTest(
    ["M04.F06.I01"],
    "型号维护：渲染标题 + 检测项目树 + 默认选中项目下列表（真库穿透）",
    { timeout: 45_000 },
    async () => {
      render(
        <CategoryDictList endpoint="/models" title="型号维护" dataFn="M04.F06.I01" />,
      );
      // B6 加载态：整页 PageLoading 门控后，标题随数据一起出现 → 并入 waitForTree
      await waitFor(() => {
        expect(screen.getByText("型号维护")).toBeTruthy();
      });
      await waitForTree();
      // 种子锚：默认选中首个检测项目（水泥），其下种子型号行渲染（真库 1 行）
      await waitFor(() => {
        expect(
          document.querySelectorAll('[data-testid="/models-list"] li').length,
        ).toBeGreaterThan(0);
      });
    },
  );

  fnTest(["M04.F07.I01"], "规格维护：渲染标题不炸", { timeout: 45_000 }, async () => {
    render(
      <CategoryDictList
        endpoint="/specifications"
        title="规格维护"
        dataFn="M04.F07.I01"
      />,
    );
    // B6 加载态：整页 PageLoading 门控后，标题随数据一起出现 → 并入 waitForTree
    await waitFor(() => {
      expect(screen.getByText("规格维护")).toBeTruthy();
    });
    await waitForTree();
  });

  fnTest(["M04.F08.I01"], "等级维护：渲染标题不炸", { timeout: 45_000 }, async () => {
    render(<CategoryDictList endpoint="/grades" title="等级维护" dataFn="M04.F08.I01" />);
    await waitFor(() => {
      expect(screen.getByText("等级维护")).toBeTruthy();
    });
    await waitForTree();
  });

  fnTest(
    ["M04.F09.I01"],
    "牌号维护：牌号种子行渲染（真库 OBJ-SP01-P2 种子穿透）",
    // 检测项目树（111 行）+ 牌号列表（35 行）两轮远程 PG 请求，全量并发下
    // 实测 24-26s，当晚 PG 抖动余量不足 —— 与 receiptsList 同档放宽到 90s。
    { timeout: 150_000 },
    async () => {
      render(
        <CategoryDictList endpoint="/brands" title="牌号维护" dataFn="M04.F09.I01" />,
      );
      // B6 加载态：整页 PageLoading 门控后，标题随数据一起出现 → 并入 waitForTree
      await waitFor(() => {
        expect(screen.getByText("牌号维护")).toBeTruthy();
      });
      // 种子锚：选中「钢筋」后其下种子牌号行渲染（牌号全部挂在 P2，水泥下为空）。
      // 文本断言也进 waitFor：行提交与断言之间的响应乱序覆盖窗口（全量并发
      // 下偶发）由轮询吸收，锚本身不变。
      await selectRebarAndAwaitRows();
      await waitFor(() => {
        expect(screen.getAllByText(P2_BRAND_NAME).length).toBeGreaterThan(0);
      });
    },
  );

  fnTest(
    ["M04.F06.I02"],
    "型号维护：新建按钮开弹窗（检测项目/名称/备注表单）",
    { timeout: 45_000 },
    async () => {
      render(
        <CategoryDictList
          endpoint="/models"
          title="型号维护"
          createDataFn="M04.F06.I02"
        />,
      );
      await waitForTree();
      // 数据源 rules 直连后主列表装载窗口可观测（PageLoading 挡交互）：
      // findByRole 轮询吸收装载窗，锚不变（REQ-2026-044 批②）。
      fireEvent.click(
        await screen.findByRole("button", { name: "新建" }, { timeout: 30_000 }),
      );
      await waitFor(() => {
        const h3 = document.querySelector("h3");
        expect(h3?.textContent).toBe("新建型号");
      });
      expect(screen.getByText("检测项目", { selector: "label" })).toBeTruthy();
    },
  );

  fnTest(
    ["M04.F06.I04"],
    "型号维护：行内删除按钮开确认弹窗",
    { timeout: 180_000 },
    async () => {
      render(
        <CategoryDictList
          endpoint="/models"
          title="型号维护"
          deleteDataFn="M04.F06.I04"
        />,
      );
      await selectRebarAndAwaitRows();
      await clickDeleteAndAwaitDialog();
    },
  );

  fnTest(["M04.F07.I02"], "规格维护：新建按钮开弹窗", { timeout: 45_000 }, async () => {
    render(
      <CategoryDictList
        endpoint="/specifications"
        title="规格维护"
        createDataFn="M04.F07.I02"
      />,
    );
    await waitForTree();
    // 数据源 rules 直连后主列表装载窗口可观测（PageLoading 挡交互）：
    // findByRole 轮询吸收装载窗，锚不变（REQ-2026-044 批②）。
    fireEvent.click(
      await screen.findByRole("button", { name: "新建" }, { timeout: 30_000 }),
    );
    await waitFor(() => {
      const h3 = document.querySelector("h3");
      expect(h3?.textContent).toBe("新建规格");
    });
  });

  fnTest(
    ["M04.F07.I04"],
    "规格维护：行内删除按钮开确认弹窗",
    { timeout: 180_000 },
    async () => {
      render(
        <CategoryDictList
          endpoint="/specifications"
          title="规格维护"
          deleteDataFn="M04.F07.I04"
        />,
      );
      await selectRebarAndAwaitRows();
      await clickDeleteAndAwaitDialog();
    },
  );

  fnTest(["M04.F08.I02"], "等级维护：新建按钮开弹窗", { timeout: 45_000 }, async () => {
    render(
      <CategoryDictList endpoint="/grades" title="等级维护" createDataFn="M04.F08.I02" />,
    );
    await waitForTree();
    // 数据源 rules 直连后主列表装载窗口可观测（PageLoading 挡交互）：
    // findByRole 轮询吸收装载窗，锚不变（REQ-2026-044 批②）。
    fireEvent.click(
      await screen.findByRole("button", { name: "新建" }, { timeout: 30_000 }),
    );
    await waitFor(() => {
      const h3 = document.querySelector("h3");
      expect(h3?.textContent).toBe("新建等级");
    });
  });

  fnTest(
    ["M04.F08.I04"],
    "等级维护：行内删除按钮开确认弹窗",
    { timeout: 180_000 },
    async () => {
      render(
        <CategoryDictList
          endpoint="/grades"
          title="等级维护"
          deleteDataFn="M04.F08.I04"
        />,
      );
      await selectRebarAndAwaitRows();
      await clickDeleteAndAwaitDialog();
    },
  );

  fnTest(["M04.F09.I02"], "牌号维护：新建按钮开弹窗", { timeout: 45_000 }, async () => {
    render(
      <CategoryDictList endpoint="/brands" title="牌号维护" createDataFn="M04.F09.I02" />,
    );
    await waitForTree();
    // 数据源 rules 直连后主列表装载窗口可观测（PageLoading 挡交互）：
    // findByRole 轮询吸收装载窗，锚不变（REQ-2026-044 批②）。
    fireEvent.click(
      await screen.findByRole("button", { name: "新建" }, { timeout: 30_000 }),
    );
    await waitFor(() => {
      const h3 = document.querySelector("h3");
      expect(h3?.textContent).toBe("新建牌号");
    });
  });

  fnTest(
    ["M04.F09.I03"],
    "牌号维护：行内删除按钮开确认弹窗",
    { timeout: 180_000 },
    async () => {
      render(
        <CategoryDictList
          endpoint="/brands"
          title="牌号维护"
          deleteDataFn="M04.F09.I03"
        />,
      );
      await selectRebarAndAwaitRows();
      await clickDeleteAndAwaitDialog();
    },
  );
});

// ---- 左树两级化（专项→项目）+ 节点计数（1.B⑫ batch 2，镜像 nextjs 28fc8bb）----
// 树父节点=检测专项（/api/inspection/specialties），叶=检测项目（归属=
// specialty-object 关联表）；无关联项目落「未分类」兜底组（真种子 111 项目
// 全关联 → 兜底组应缺位）。节点计数：叶=该项目当前码表条目数、父=子叶之和，
// 计数来自全量拉一次 catalog 列表（禁带 pageSize——rules 端 LIMIT/OFFSET 真
// 切片，硬传 200 漏计首屏外条目；本仓测试后端 nextjs 仅回显不切片，该语义
// 钉在切片后端才红，仍按正典钉全量计数）。断言值全部由 SEED 直推（同
// P2_BRAND_NAME 模式），种子快照漂移时断言自洽不脆。
describe("码表树两级化（专项→项目）+ 节点计数", () => {
  /** 按对象码归堆种子行数（计数断言真源） */
  function countByObject(
    rows: Array<{ inspection_object_code: string }>,
  ): Record<string, number> {
    const out: Record<string, number> = {};
    for (const r of rows) {
      out[r.inspection_object_code] = (out[r.inspection_object_code] ?? 0) + 1;
    }
    return out;
  }

  const modelCount = countByObject(SEED.inspectionModels);
  const gradeCount = countByObject(SEED.inspectionGrades);
  const SP01 = SEED.inspectionSpecialties.find((s) => s.code === "SP01")!;
  const SP02 = SEED.inspectionSpecialties.find((s) => s.code === "SP02")!;
  const P2 = SEED.inspectionObjects.find((o) => o.code === "OBJ-SP01-P2")!;
  const P5 = SEED.inspectionObjects.find((o) => o.code === "OBJ-SP01-P5")!;
  const sp01Members = SEED.inspectionSpecialtyObjects
    .filter((l) => l.inspection_specialty_code === "SP01")
    .map((l) => l.inspection_object_code);
  const sumBy = (counts: Record<string, number>) =>
    sp01Members.reduce((s, o) => s + (counts[o] ?? 0), 0);
  /** SP01 下首个有型号且非默认选中项目的叶子（点击切换测试的目标叶——
   *  若目标=默认对象，行集合不变，「旧行消失」断言恒假） */
  const defaultObjectCode = SEED.inspectionObjects[0]!.code;
  const targetLeaf = sp01Members.find(
    (o) => o !== defaultObjectCode && (modelCount[o] ?? 0) > 0,
  )!;
  const targetLeafRow = SEED.inspectionModels.find(
    (m) => m.inspection_object_code === targetLeaf,
  )!.code;
  /** 默认选中项目（objects 首个）的首个型号行 */
  const defaultRow = SEED.inspectionModels.find(
    (m) => m.inspection_object_code === SEED.inspectionObjects[0]!.code,
  )!.code;

  beforeEach(() => {
    installRealChain();
  });

  fnTest(
    ["M04.F06.I01"],
    "左树两级：专项父节点分组项目叶子，节点计数=型号总量（父=子叶之和），全关联种子无未分类组",
    { timeout: 120_000 },
    async () => {
      render(
        <CategoryDictList endpoint="/models" title="型号维护" dataFn="M04.F06.I01" />,
      );
      // 专项父节点出现（现实现平铺对象、无专项节点 → 红）
      const spNode = await screen.findByTestId(
        `tree-node-${SP01.code}`,
        {},
        { timeout: 60_000 },
      );
      expect(spNode.textContent).toContain(SP01.name);
      // 真链路 B6 重门控瞬窗（本文件 selectRebarAndAwaitRows 同族）：findByTestId
      // 可能抓到「树已渲、列表未到」的瞬窗，其后整页短暂回 PageLoading——
      // 全部计数/叶子断言进 waitFor 轮询吸收，裸 getByTestId 会打在加载态上
      await waitFor(
        () => {
          // 父节点计数 = 其下项目型号数之和（SP01 全家族型号都在它名下）
          expect(screen.getByTestId(`tree-count-${SP01.code}`).textContent).toBe(
            String(sumBy(modelCount)),
          );
          // 项目叶子在父节点之下渲染，计数=该项目型号数
          expect(screen.getByTestId(`tree-node-${P2.code}`).textContent).toContain(
            P2.name.slice(0, 2),
          );
          expect(screen.getByTestId(`tree-count-${P2.code}`).textContent).toBe(
            String(modelCount[P2.code] ?? 0),
          );
          // 零条目专项也在树（计数 0 徽标恒在）
          expect(screen.getByTestId(`tree-node-${SP02.code}`).textContent).toContain(
            SP02.name.slice(0, 2),
          );
          expect(screen.getByTestId(`tree-count-${SP02.code}`).textContent).toBe("0");
        },
        { timeout: 30_000 },
      );
      // 真种子 111 项目全关联 → 「未分类」兜底组不得凭空出现
      expect(screen.queryByTestId("tree-node-__unlinked")).toBeNull();
    },
  );

  it(
    "计数全量不被切片截断（计数请求禁带 pageSize；rules 端 LIMIT/OFFSET 真切片语义钉）",
    { timeout: 120_000 },
    async () => {
      // 正典钉背景（nextjs 28fc8bb）：计数请求硬传 pageSize:200，rules catalog
      // 列表是真切片 → 首屏 200 行之外全部漏计（等级 402 行实测截断）。
      // 真种子等级 386 行全挂 SP01，其中 OBJ-SP01-P5=129 行排在累计 200 行
      // 之后——截断实现必漏计。本仓测试后端 nextjs「仅回显不切片」，该钉在
      // nextjs 上恒绿、在 rules 后端才红；按正典照钉全量计数语义。
      render(<CategoryDictList endpoint="/grades" title="等级维护" />);
      await screen.findByTestId(`tree-node-${SP01.code}`, {}, { timeout: 60_000 });
      // 计数异步晚于树本体 + 重门控瞬窗——计数断言全进 waitFor（等级 386 行
      // 全量拉取，截断实现必漏计 P5）
      await waitFor(
        () => {
          expect(screen.getByTestId(`tree-count-${P5.code}`).textContent).toBe(
            String(gradeCount[P5.code] ?? 0),
          );
          expect(screen.getByTestId(`tree-count-${SP01.code}`).textContent).toBe(
            String(sumBy(gradeCount)),
          );
        },
        { timeout: 30_000 },
      );
    },
  );

  fnTest(
    ["M04.F06.I01"],
    "叶子点击选中加载列表（选中行为保持）",
    { timeout: 120_000 },
    async () => {
      render(<CategoryDictList endpoint="/models" title="型号维护" />);
      // 默认选中首个项目的型号行首屏渲染
      await screen.findByTestId(`row-${defaultRow}`, {}, { timeout: 60_000 });
      // 点另一叶子 → 列表切到该项目的行
      fireEvent.click(screen.getByTestId(`tree-node-${targetLeaf}`));
      expect(
        await screen.findByTestId(`row-${targetLeafRow}`, {}, { timeout: 30_000 }),
      ).toBeTruthy();
      expect(screen.queryByTestId(`row-${defaultRow}`)).toBeNull();
    },
  );

  it("父节点点击折叠/展开子叶（计数徽标恒在）", { timeout: 120_000 }, async () => {
    render(<CategoryDictList endpoint="/models" title="型号维护" />);
    await screen.findByTestId(`tree-node-${defaultObjectCode}`, {}, { timeout: 60_000 });
    // 等列表行到位再动手（B6 门控瞬窗里树本体可能先于列表短暂出现——
    // 行到位即瞬窗已过，否则折叠断言可能吸收掉点击造成假阳性）
    await screen.findByTestId(`row-${defaultRow}`, {}, { timeout: 60_000 });
    // 折叠 SP01：子叶隐藏，父节点计数徽标仍在
    fireEvent.click(screen.getByTestId(`tree-node-${SP01.code}`));
    await waitFor(
      () => {
        expect(screen.queryByTestId(`tree-node-${defaultObjectCode}`)).toBeNull();
      },
      { timeout: 30_000 },
    );
    expect(screen.getByTestId(`tree-count-${SP01.code}`).textContent).toBe(
      String(sumBy(modelCount)),
    );
    // 再点展开：子叶恢复
    fireEvent.click(screen.getByTestId(`tree-node-${SP01.code}`));
    expect(
      await screen.findByTestId(
        `tree-node-${defaultObjectCode}`,
        {},
        { timeout: 30_000 },
      ),
    ).toBeTruthy();
  });

  it("码表表单弹窗形状：备注多行 textarea + 弹窗加宽", { timeout: 120_000 }, async () => {
    // 工程钉不挂 fn ID（UI 形状不变式）：正典 28fc8bb 用户指令「备注改成多行，
    // 对话框宽一点」——备注 textarea 多行 + 表单弹窗 w-[768px] 加宽。
    render(<CategoryDictList endpoint="/models" title="型号维护" />);
    await screen.findByTestId(`tree-node-${SP01.code}`, {}, { timeout: 60_000 });
    // 行到位=瞬窗已过，「新建」按钮不会在点击瞬间被 PageLoading 换走
    await screen.findByTestId(`row-${defaultRow}`, {}, { timeout: 60_000 });
    fireEvent.click(screen.getByRole("button", { name: "新建" }));
    await waitFor(() => {
      expect(document.querySelector("h3")?.textContent).toBe("新建型号");
    });
    const dialog = document.querySelector(
      ".bg-white.rounded-lg.shadow-xl",
    ) as HTMLElement | null;
    expect(dialog).toBeTruthy();
    expect(dialog!.className).toContain("w-[768px]");
    expect(dialog!.querySelector("textarea")).toBeTruthy();
  });
});
// ---- 开发期 hint 摘除钉（2026-12-01 用户指令，镜像 nextjs 5824aff）----
// 「InspectionModel 实体码表，按检测项目过滤；拖拽调整顺序」这类开发期提示文案
// 不应出现在任何码表页——四页逐一渲染真实 page 组件钉死。工程钉不挂 fn ID
// （fn.ts 纪律，同 1.B⑫ hint 摘除正典批）。
describe("码表页不渲染开发期 hint 文案", () => {
  const pages: Array<[string, ComponentType]> = [
    ["型号维护", ModelsPage],
    ["规格维护", SpecificationsPage],
    ["等级维护", GradesPage],
    ["牌号维护", BrandsPage],
  ];

  for (const [title, Page] of pages) {
    it(`${title}：不出现「实体码表」提示`, { timeout: 60_000 }, async () => {
      render(<Page />);
      // B6 加载态：整页 PageLoading 门控后，标题随数据一起出现
      await waitFor(() => {
        expect(screen.getByText(title)).toBeTruthy();
      });
      expect(screen.queryByText(/实体码表/)).toBeNull();
    });
  }
});
