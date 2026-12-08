// M04.F08 等级维护 — CategoryDictList endpoint=/grades（saas 菜单 m-grades）
import { CategoryDictList } from "@/features/dicts/CategoryDictList";

export default function GradesPage() {
  return (
    <CategoryDictList
      endpoint="/grades"
      title="等级维护"
      // 2026-12-09 人裁（1.B⑫ hint 摘除批）：开发期「实体码表」提示文案退役——
      // 生产界面不挂开发期导览（镜像 lab-nextjs 5824aff 正典裁定）
      dataFn="M04.F08.I01"
      createDataFn="M04.F08.I02"
      editDataFn="M04.F08.I03"
      deleteDataFn="M04.F08.I04"
    />
  );
}
