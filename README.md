# 💱 Currency Converter (Free API)

Modern converter with **swap**, **live rates**, **30-day chart**, **offline cache**, and **dark/light mode**.

## Run
Open `index.html` (yoki VS Code **Live Server**).

## Features
- Convert amount between any currencies
- Swap (⇄), quick UZS⇄USD
- Latest rate + date
- 30-day history chart (Chart.js)
- Offline cache fallback (localStorage)
- Dark/Light mode

## API
- **Frankfurter** (ECB rates, no key):  
  - Latest: `/v1/latest?base=USD&symbols=EUR`  
  - Currencies: `/v1/currencies`  
  - Timeseries: `/v1/<start>..<end>?base=USD&symbols=EUR`  
  Updated daily ~16:00 CET.  
  Source: frankfurter.dev.  

## Author 
**Bobokulov Shakhzod**