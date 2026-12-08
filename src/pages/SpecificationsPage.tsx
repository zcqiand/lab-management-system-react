// M04.F07 规格维护 — CategoryDictList endpoint=/specifications（saas 菜单 m-specs）
import { CategoryDictList } from "@/features/dicts/CategoryDictList";

export default function SpecificationsPage() {
  return (
    <CategoryDictList
      endpoint="/specifications"
      title="规格维护"
      // 2026-12-09 人裁（1.B⑫ hint 摘除批）：开发期「实体码表」提示文案退役——
      // 生产界面不挂开发期导览（镜像 lab-nextjs 5824aff 正典裁定）
      dataFn="M04.F07.I01"
      createDataFn="M04.F07.I02"
      editDataFn="M04.F07.I03"
      deleteDataFn="M04.F07.I04"
    />
  );
}
