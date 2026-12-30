# 3. Excel libraries

**Decision.** Use `read-excel-file` and `write-excel-file`, from their `universal-single-thread` entry points.

**Why.** ExcelJS has had no release since October 2023 and brings known advisories. These two are maintained and far smaller.

**Evidence.** Leading zeros, 20-digit identifiers, formula-like text, Arabic, Malayalam and padded text survive in both directions against openpyxl, and in the isolated worker.

**Consequences.** Always read with `trim: false`, because the default silently removes spaces. The default entry points start their own blob workers, which our policy blocks. Conversion keeps values, not full formatting. Large workbooks, dates and formulas still need tests before the Tables studio ships.
