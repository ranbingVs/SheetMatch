# SheetMatch

Compare order and payment spreadsheets in your browser. Find missing receipts, amount differences and duplicate IDs, then export a color-coded Excel report. No sign-up, backend or file upload.

**[Try the live demo](https://ranbingvs.github.io/SheetMatch/)** · **[Download for offline use](https://github.com/ranbingVs/SheetMatch/releases/latest/download/SheetMatch.html)** · [中文说明](#中文说明)

![SheetMatch showing a sample of 20 groups, eight to review](preview.png)

## Try it in a minute

1. Open the demo and select **8 to review**. Open **SO-10483** to see the order for 459.90 and the payment of 429.90. The difference is −30.00.
2. Open **SO-10485**. Two payments share an ID. Check the original rows before deciding whether this is a duplicate or a split payment.
3. In **Rules**, set the tolerance to 0.01. One additional group now matches.
4. Choose **Export report**. The workbook contains a summary of the rules and counts, **all** results regardless of filters, and the source keys, amounts and record numbers for each group.

To try your own data, import an order file on the left and payments on the right. The first real import clears both samples. Check the worksheet, key and amount columns on each side. If IDs repeat across stores, choose Store as a second key on both sides. Try the included [orders](samples/orders.csv) and [payments](samples/payments.csv) first.

## What the numbers mean

- Difference = payment − order. Values use integer cents. Use **one currency** with a decimal point, at most two decimals and optional thousands commas. Currency symbols are ignored. No currency conversion or fee adjustments.
- One-to-one matches only. Duplicate keys are held for review, never summed. Missing keys do not match. Blank or invalid amounts are flagged. A row with multiple issues can be counted in only one group status.
- Keys are trimmed and case-sensitive by default. Keep long IDs or leading zeros as text in your source workbook. Excel formulas use stored results only. Recalculate and save first.
- XLSX, CSV or TSV with headers in the first nonempty row. Visible worksheets only. Maximum 25 MB per file, 100,000 rows and 300 columns per sheet. Large imports and Excel exports depend on available browser memory. Split large files. CSV record numbers count records, including the header, not physical lines inside quoted fields.
- Use the results as a review aid. Check your source data before acting on a discrepancy.

## Privacy and feedback

For sensitive work, download **SheetMatch.html** from Releases, disconnect and open it in Chrome or Edge. All dependencies are bundled. The app stores only your language preference. Reload to discard loaded files. Treat exported reports as confidential.

[Report a problem or request a feature](https://github.com/ranbingVs/SheetMatch/issues). Include the browser, file type, expected result and a few **invented** rows. Never attach actual orders, customer details or account information.

## 中文说明

**[在线试用](https://ranbingvs.github.io/SheetMatch/)** · **[下载单文件离线版](https://github.com/ranbingVs/SheetMatch/releases/latest/download/SheetMatch.html)**

下载后双击 HTML 文件即可使用，无需安装。右上角切换中英文。选择「8 组待核对」可只看异常，点击订单可查看两张表的原始记录序号和金额。

1. 分别导入订单和收款表。支持 XLSX、CSV、TSV，首个非空行作为表头。选择工作表并确认匹配字段和金额字段。长订单号请以文本格式保存。
2. 同一订单号跨门店复用时，在「匹配规则」中把门店设为第二字段。容差默认零，按差额绝对值判断，包含边界。
3. 差额为收款减去订单金额。只核对同一币种、最多两位小数的金额，不处理汇率或手续费。重复键不自动求和，空键不互相匹配，公式仅读取缓存值。
4. 导出 Excel 后核对「概览」「对账结果」「来源明细」。筛选不影响导出范围。示例应有 12 组匹配、3 组差额、2 组仅订单、2 组仅收款和 1 组重复。
5. 单文件上限 25 MB，每表最多 10 万行、300 列。大文件建议分批。请使用可信文件，报告需要人工复核。反馈问题时请使用虚构数据。

## Development

Use Node.js 20 or newer. Run `npm ci --ignore-scripts`, `npm test`, then `npm run build`. The output in `docs/index.html` is the full offline app. No server is required. The same build regenerates the two demo CSVs. Source is under `src/`. See [third-party notices](THIRD_PARTY.txt).
