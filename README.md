# SheetMatch 0.2 · Monthly reconciliation for Excel and CSV

Compare order and payment exports from multiple spreadsheets. Save a mapping, select a month, and export a review queue with source files and row numbers. The app runs in your browser without uploading your records.

**[Try the demo · 在线试用](https://ranbingvs.github.io/SheetMatch/)** · [Offline HTML · 离线版](https://github.com/ranbingVs/SheetMatch/releases/latest/download/SheetMatch.html) · [Sample workbook · 示例月报](https://github.com/ranbingVs/SheetMatch/releases/download/v0.2.0/SheetMatch-Sample-2026-11.xlsx) · [English guide](#monthly-reconciliation)

打开示例，点击「8 组待核对」，查看订单 SO-10483 的 30.00 差额，再点「生成月报」。离线使用时，下载 SheetMatch.html 后双击打开，无需安装或登录。右上角可切换中英文。

![Batch workspace](preview.png)

## 每月使用

1. 在订单侧一次多选本月订单文件，在收款侧多选相应的收款文件。每个工作簿选一个可见工作表，确认合并。点击文件名查看清单、追加或移除文件。同侧文件按共同表头对齐，允许列顺序不同。避免选取日期范围重叠的重复导出。
2. 核实订单号、金额、日期字段。可用「匹配规则」设置第二字段、容差或忽略大小写。若订单号有前导零或超过 15 位，先在 Excel 中保存为文本。日期建议使用 YYYY-MM-DD。支持 Excel 日期、四位年开头的年月日及对应时间戳。公式只读缓存结果。
3. 首次打开「规则模板」，取名并保存。以后使用同一浏览器和同一路径打开工具，导入文件后套用。模板保存两侧字段名、匹配选项和容差，不保存文件、账单、月份或工作表选择。更换浏览器、移动本地文件、清理站点数据或使用隐私模式可能使模板不可用。
4. 在报表期间选择月份，再点「生成月报」。按订单日和收款日分别筛选，跨月收款可能只显示在一侧。无效日期另列。选「全部日期」可核对整个批次。没有日期字段时只支持整批对账。
5. 报告包括概览、对账结果、可追溯到工作表与行号的来源明细、每日汇总、文件清单和待处理清单。有日期异常时，按月报告另附日期异常表。

原始金额合计含重复行，跳过无法解析的金额。原始合计的差值不能用作欠款结论。差额按有效的一对一收款金额减订单金额计算。重复键保留明细，不自动相加。单一币种，最多两位小数，金额示例 1,234.56。每文件最多 25 MB，每侧合并不超过 10 万行，每表最多 300 列。大文件建议分批，导出上限取决于浏览器可用内存。

## Monthly reconciliation

Open `docs/index.html` locally. Select multiple files on each side and one visible worksheet per file. Columns with matching names are aligned even when reordered. Check your ID, amount and date fields. Add a store or other second key under Rules, then save the settings under Templates. Reuse after importing next month's files. Only field names, rule settings, template names and language are saved locally in the same browser.

Choose a reporting month and export. The two sides are filtered by their own dates. Cross-month pairs can appear on just one side. Use All dates for the entire batch. Review the exception queue and any invalid dates. Gross totals include duplicate rows and skip invalid amounts. Use one currency and two decimal places. No files are uploaded.

Try November 2026 in the included demo. Expect 20 groups, 12 matches, 8 to review and 37 source records. The four demo CSV files are in `samples/batch/`.

## Feedback · 反馈

[Tell us what took the most time during your last reconciliation.](https://github.com/ranbingVs/SheetMatch/issues/new) Which two exports were involved, roughly how many rows did you check, and which step still required manual work? Issues are public. Use invented examples only. Do not share real invoices, order numbers, bank information or customer details.

欢迎通过 [GitHub Issues](https://github.com/ranbingVs/SheetMatch/issues/new) 告诉我们你每月核对哪两种报表、大约多少行，以及哪一步最耗时。反馈公开可见，请只使用虚构数据。

## Development

Use Node.js 20 or newer. Run `npm ci --ignore-scripts`, `npm test`, then `npm run build`. The result is a standalone HTML file including all runtime dependencies. See [third-party notices](THIRD_PARTY.txt).
