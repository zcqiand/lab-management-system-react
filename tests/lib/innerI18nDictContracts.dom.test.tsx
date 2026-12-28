// 六语内页波 R-B（2026-12-27，Phase 1 UI chrome）：字典维护页/合同页词条与接线。
// 工程设施测试（不挂功能 ID）：默认 zh-CN 保持既有字面量；切 en 后即时重译。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DEFAULT_LOCALE, setLocale, t } from "@/i18n";

vi.mock("@/api/endpoints/inspection-catalog/inspection-catalog", () => {
  const empty = () => Promise.resolve({ data: { items: [] } });
  return {
    catalogListModels: vi.fn(empty),
    catalogListSpecs: vi.fn(empty),
    catalogListGrades: vi.fn(empty),
    catalogListBrands: vi.fn(empty),
    catalogCreateModel: vi.fn(),
    catalogCreateSpec: vi.fn(),
    catalogCreateGrade: vi.fn(),
    catalogCreateBrand: vi.fn(),
    catalogUpdateModel: vi.fn(),
    catalogUpdateSpec: vi.fn(),
    catalogUpdateGrade: vi.fn(),
    catalogUpdateBrand: vi.fn(),
    catalogDeleteModel: vi.fn(),
    catalogDeleteSpec: vi.fn(),
    catalogDeleteGrade: vi.fn(),
    catalogDeleteBrand: vi.fn(),
  };
});

vi.mock("@/api/endpoints/inspection-dictionary/inspection-dictionary", () => ({
  inspectionDictionaryListObjects: vi.fn(() =>
    Promise.resolve({
      data: { items: [{ code: "OBJ1", name: "水泥", sortOrder: 1 }] },
    }),
  ),
  inspectionDictionaryListSpecialties: vi.fn(() =>
    Promise.resolve({ data: { items: [] } }),
  ),
  inspectionDictionaryListSpecialtyObjectLinks: vi.fn(() =>
    Promise.resolve({ data: { items: [] } }),
  ),
}));

vi.mock("@/api/endpoints/contracts/contracts", () => ({
  contractsListContracts: vi.fn(() => Promise.resolve({ data: { items: [], total: 0 } })),
  contractsCreateContract: vi.fn(),
  contractsUpdateContract: vi.fn(),
  contractsDeleteContract: vi.fn(),
}));

import BrandsPage from "@/pages/BrandsPage";
import ModelsPage from "@/pages/ModelsPage";
import { ContractsList } from "@/features/contracts/ContractsList";

beforeEach(() => {
  cleanup();
  setLocale(DEFAULT_LOCALE);
});

afterEach(() => {
  cleanup();
  setLocale(DEFAULT_LOCALE);
});

describe("六语内页波 R-B：词目录", () => {
  it("dict/contracts 键 zh-CN 原字面量且 en 可用", () => {
    expect(t("dict.brands.title")).toBe("牌号维护");
    expect(t("dict.entity.brands")).toBe("牌号");
    expect(t("dict.dialog.create", { entity: "牌号" })).toBe("新建牌号");
    expect(t("dict.dialog.edit", { entity: "牌号" })).toBe("编辑牌号");
    expect(t("dict.objectsHeader")).toBe("检测项目");
    expect(t("dict.unlinked")).toBe("未分类");
    expect(t("dict.noData")).toBe("暂无数据");
    expect(t("dict.deleteTitle")).toBe("删除确认");
    expect(t("dict.deleteMessage", { name: "X" })).toBe("确定删除「X」？");
    expect(t("dict.code")).toBe("编码");

    expect(t("contracts.title")).toBe("合同管理");
    expect(t("contracts.subtitle")).toBe("M02.F01 合同 CRUD 与工程信息维护");
    expect(t("contracts.new")).toBe("新建合同");
    expect(t("contracts.deleteTitle")).toBe("删除合同");
    expect(t("contracts.deleteConfirm", { code: "C-1" })).toBe(
      "确认删除合同 C-1？此操作不可撤销。",
    );
    expect(t("contracts.field.inspectionPerson")).toBe("检测人");
    expect(t("contracts.field.inspectionPhone")).toBe("检测人电话");
    expect(t("contracts.field.entrustedDate")).toBe("签订日期 (YYYY-MM-DD)");

    setLocale("en");
    expect(t("dict.brands.title")).toBe("Brand Maintenance");
    expect(t("dict.entity.brands")).toBe("Brand");
    expect(t("dict.dialog.create", { entity: "Brand" })).toBe("Create Brand");
    expect(t("dict.code")).toBe("Code");
    expect(t("contracts.title")).toBe("Contract Management");
    expect(t("contracts.deleteTitle")).toBe("Delete Contract");
    expect(t("contracts.deleteConfirm", { code: "C-1" })).toBe(
      "Delete contract C-1? This action cannot be undone.",
    );
    expect(t("contracts.field.inspectionPerson")).toBe("Inspector");
    expect(t("contracts.field.inspectionPhone")).toBe("Inspector Phone");
  });
});

describe("六语内页波 R-B：组件", () => {
  it("zh-CN 默认面保持既有字面量（牌号页）", async () => {
    render(<BrandsPage />);
    expect(await screen.findByRole("heading", { name: "牌号维护" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "新建" }));
    expect(screen.getByRole("heading", { name: "新建牌号" })).toBeTruthy();
    expect(screen.getByText("编码")).toBeTruthy();
    expect(screen.getByText("名称")).toBeTruthy();
    expect(screen.getByText("备注")).toBeTruthy();
  });

  it("en 下牌号页与合同页走六语目录", async () => {
    setLocale("en");
    render(<BrandsPage />);
    expect(
      await screen.findByRole("heading", { name: "Brand Maintenance" }),
    ).toBeTruthy();
    expect(screen.getByText("Test Items")).toBeTruthy();
    expect(screen.getByText("Uncategorized")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "New" }));
    expect(screen.getByRole("heading", { name: "Create Brand" })).toBeTruthy();
    expect(screen.getByText("Code")).toBeTruthy();
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.getByText("Remark")).toBeTruthy();
    cleanup();

    render(<ModelsPage />);
    expect(
      await screen.findByRole("heading", { name: "Model Maintenance" }),
    ).toBeTruthy();
    cleanup();

    render(<ContractsList />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Contract Management" })).toBeTruthy(),
    );
    expect(screen.getByRole("button", { name: "New Contract" })).toBeTruthy();
    expect(screen.getByText("All statuses")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Search" })).toBeTruthy();
    expect(screen.getByText("Contract Code")).toBeTruthy();
    expect(screen.getByText("Project Name")).toBeTruthy();
    expect(screen.getByText("Signing Date")).toBeTruthy();
    expect(screen.getByText("No data", { exact: false })).toBeTruthy();
  });
});
