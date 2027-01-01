# Stock Sense AI · Historical NSE scanner

[Open scanner](https://aakashpro50.github.io/stock-sense-ai/) · [Sample CSV](example.csv)

Analyze daily price histories on your device. Choose one or several CSV files, paste a table, or enter the closing prices of a single stock in chronological order. Filter the results, inspect a chart and export the filtered list. No live quotes, broker access, machine learning or orders. Sample data is synthetic.

## Import rules

- Provide at least 20 distinct observations per symbol. One daily bhavcopy cannot establish a trend. Combine files with consistent headers, or use a multi-day export. Maximum file batch size is 25 MB.
- For historical exports without a symbol column, enter one symbol. Use this only for a single stock. Supported data includes Symbol / Date / Close, NSE-style DATE1 / CLOSE_PRICE, and UDiFF TckrSymb / TradDt / ClsPric. If a series column is present only EQ rows are accepted.
- ISO dates, day-first numeric dates and English month abbreviations work. Quote values containing commas. Comma, semicolon and tab delimiters work. Without headers use symbol,date,open,high,low,close[,volume]. One record per line. Exact close fields take priority over last price. Previous close is never substituted. Missing OHLC fields use close.
- First valid observation per symbol and date wins. Skipped counts include duplicate, invalid and non-EQ rows. Check corporate actions and gaps at the source. There is no split adjustment or exchange calendar. Cards show their own last date.

## Calculation conventions

Wilder RSI(14) uses 50 when both smoothed gains and losses are zero. EMAs start at the first full simple average. MACD(12,26,9) begins with 34 observations, and five-session comparison needs 39. Range uses up to 252 observations. Missing volume prevents a ratio. The denominator is the prior 20 sessions excluding today. Scores count each positive or negative check once. Equal and unavailable comparisons do not vote. Thresholds are educational heuristics, not validated forecasts or investment advice.

Run `node --test tests/*.mjs` with Node 24. The tests include 200 deterministic histories and synthetic import fixtures. Open index.html directly to try the scanner.
