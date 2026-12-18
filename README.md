# SheetMatch 0.3 · Offline Excel tools & reusable workflows

Combine weekly spreadsheets, keep the latest order per ID and export a file per store. SheetMatch runs in your browser, with English and Chinese controls. Your input files stay on your device.

**[Try the workflow · 在线试用](https://ranbingvs.github.io/SheetMatch/#flow)** · [Offline HTML · 离线版](https://github.com/ranbingVs/SheetMatch/releases/latest/download/SheetMatch.html) · [Sample files · 示例包](https://github.com/ranbingVs/SheetMatch/releases/latest/download/SheetMatch-Samples.zip) · [Monthly reconciliation · 月度对账](https://ranbingvs.github.io/SheetMatch/#recon)

![SheetMatch workflow showing 12 input rows and 7 orders](preview.png)

## Try it in one minute · 一分钟试用

1. Open **Workflows**. Two sample workbooks contain 12 rows. The steps trim text, keep the last row for each ID and multiply Qty by Price. Check the 7 remaining orders. For A103, the corrected price is 118 and the total is 354.
2. Enable **Split into ZIP on export**, group by **Store**, then run the workflow. Open the ZIP to find three files for Nanjing, Shanghai and Xiamen.
3. Save the workflow. Import the two Week files from the sample pack in order, apply the saved workflow and repeat. The last record depends on file and row order.

打开「自动化工作流」，两份周报共 12 行。清理空格、按 ID 保留最后一条、计算金额后剩 7 笔订单。勾选「拆成多个文件后导出 ZIP」，按 Store 分组，导出南京、上海和厦门三份表。在「我的流程」保存步骤，下次导入同列名的文件即可套用。保留最后一条取决于文件和行的先后顺序。

下载 SheetMatch.html 后双击打开即可离线使用，无需安装或登录。右上角可切换中英文。

| Tool · 工具 | What you can do · 用法 |
| --- | --- |
| [Compare · 表格比较](https://ranbingvs.github.io/SheetMatch/#compare) | Match by row number or ID, align columns by name and export before/after values. 标记增删行列、修改、空编号和重复编号。 |
| [Clean · 清洗去重](https://ranbingvs.github.io/SheetMatch/#clean) | Normalize text, remove duplicates by selected fields and fill missing values. 选列去重，保留首条或末条。 |
| [Split · 拆分](https://ranbingvs.github.io/SheetMatch/#split) | Create a ZIP by column or row count. 按列分组或固定行数拆分，每份保留表头。 |
| [Merge · 合并](https://ranbingvs.github.io/SheetMatch/#merge) | Align reordered columns and optionally record the original file, sheet and row. 可取全部列、共同列，或要求列名完全一致。 |
| [Convert · 格式转换](https://ranbingvs.github.io/SheetMatch/#convert) | Export XLSX, JSON, CSV or SQL INSERT statements for SQLite, MySQL, SQL Server and PostgreSQL. SQL 仅生成脚本，请检查目标表和字段后再使用。 |
| [PDF tables · PDF 提取](https://ranbingvs.github.io/SheetMatch/#pdf) | Try the 2-page demo, adjust page range, margins and column breaks, then send the table to Workflows. 支持可选择文字的 PDF，跨页可跳过重复表头。 |
| [Workflows · 自动化工作流](https://ranbingvs.github.io/SheetMatch/#flow) | Reorder steps, filter, sort, calculate, select or rename columns, preview and save rules. 可将处理结果用作月度对账的订单表或收款表。 |

### Limits · 使用边界

- Use XLSX, CSV or TSV with headers in the first nonempty row. Choose one visible sheet per file. Save legacy XLS as XLSX first. Tools compare and export **values**. Formulas use cached results only. Styles, macros and formulas are excluded. 文本编号请先设为文本，避免丢失前导零。CSV 对疑似公式的文本加单引号保护。
- Up to 25 MB per file, 100,000 rows and 300 columns per merged batch, 500 files per split and 200,000 reported differences. Browser memory may constrain large exports. 大文件建议分批操作。
- Text PDFs up to 200 pages. Check the preview, especially for merged cells and multiline text. 扫描件请先做 OCR，复杂版式需人工核对。PDF 提取与比较结果可以送入工作流，保存的步骤从表格数据开始。
- Saved workflows include column names, settings and any filter or replacement text you enter. They stay in browser storage at the current site or file location. Avoid sensitive literals. 工作流保存规则和自填参数，原始文件不保存。更换浏览器、移动离线文件或清理网站数据后，已存流程可能无法使用。

## 每月使用

1. 在订单侧一次多选本月订单文件，在收款侧多选相应的收款文件。每个工作簿选一个可见工作表，确认合并。点击文件名查看清单、追加或移除文件。同侧文件按共同表头对齐，允许列顺序不同。避免选取日期范围重叠的重复导出。
2. 核实订单号、金额、日期字段。可用「匹配规则」设置第二字段、容差或忽略大小写。若订单号有前导零或超过 15 位，先在 Excel 中保存为文本。日期建议使用 YYYY-MM-DD。支持 Excel 日期、四位年开头的年月日及对应时间戳。公式只读缓存结果。
3. 首次打开「规则模板」，取名并保存。以后使用同一浏览器和同一路径打开工具，导入文件后套用。模板保存两侧字段名、匹配选项和容差，不保存文件、账单、月份或工作表选择。更换浏览器、移动本地文件、清理站点数据或使用隐私模式可能使模板不可用。
4. 在报表期间选择月份，再点「生成月报」。按订单日和收款日分别筛选，跨月收款可能只显示在一侧。无效日期另列。选「全部日期」可核对整个批次。没有日期字段时只支持整批对账。
5. 报告包括概览、对账结果、可追溯到工作表与行号的来源明细、每日汇总、文件清单和待处理清单。有日期异常时，按月报告另附日期异常表。

原始金额合计含重复行，跳过无法解析的金额。原始合计的差值不能用作欠款结论。差额按有效的一对一收款金额减订单金额计算。重复键保留明细，不自动相加。单一币种，最多两位小数，金额示例 1,234.56。每文件最多 25 MB，每侧合并不超过 10 万行，每表最多 300 列。大文件建议分批，导出上限取决于浏览器可用内存。

## Monthly reconciliation

Open `docs/index.html` locally. Select multiple files on each side and one visible worksheet per file. Columns with matching names are aligned even when reordered. Check your ID, amount and date fields. Add a store or other second key under Rules, then save the settings under Templates. Reuse after importing next month's files. Reconciliation templates store field names and rule settings locally in the same browser.

Choose a reporting month and export. The two sides are filtered by their own dates. Cross-month pairs can appear on just one side. Use All dates for the entire batch. Review the exception queue and any invalid dates. Gross totals include duplicate rows and skip invalid amounts. Use one currency and two decimal places. No files are uploaded.

Try November 2026 in the included demo. Expect 20 groups, 12 matches, 8 to review and 37 source records. The four demo CSV files are in `samples/batch/`.

## Feedback · 反馈

[Tell us what took the most time during your last reconciliation.](https://github.com/ranbingVs/SheetMatch/issues/new) Which two exports were involved, roughly how many rows did you check, and which step still required manual work? Issues are public. Use invented examples only. Do not share real invoices, order numbers, bank information or customer details.

欢迎通过 [GitHub Issues](https://github.com/ranbingVs/SheetMatch/issues/new) 告诉我们你每月核对哪两种报表、大约多少行，以及哪一步最耗时。反馈公开可见，请只使用虚构数据。

## Development

Use Node.js 20 or newer. Run `npm ci --ignore-scripts`, `npm test`, then `npm run build`. The result is a standalone HTML file including all runtime dependencies. See [third-party notices](THIRD_PARTY.txt).
