import json, time, math, re
NOW = int(time.time())
COINS = [("bitcoin","btc","Bitcoin",92345.12,1.8,-3.2,1_830_000_000_000,1),("ethereum","eth","Ethereum",3120.55,-0.9,2.1,375_000_000_000,2),("tether","usdt","Tether",1.0002,0.01,0.0,150_000_000_000,3),("solana","sol","Solana",141.2,3.4,6.0,70_000_000_000,6),("dogecoin","doge","Dogecoin",0.1523,-2.2,-5.1,22_000_000_000,9)]
def coin(c):
    cid,sym,name,p,ch,ch7,mc,rank=c
    spark=[p*(1+0.03*math.sin(i/9)+i*0.0002) for i in range(168)]
    return {"id":cid,"symbol":sym,"name":name,"current_price":p,"price_change_percentage_24h":ch,"price_change_percentage_7d_in_currency":ch7,"market_cap":mc,"market_cap_rank":rank,"total_volume":mc*0.03,"high_24h":p*1.02,"low_24h":p*0.97,"ath":p*1.37,"ath_date":"2025-10-06T00:00:00.000Z","ath_change_percentage":-27.0,"circulating_supply":mc/p,"max_supply":21e6 if cid=="bitcoin" else None,"sparkline_in_7d":{"price":spark},"last_updated":"2026-12-11T20:00:00.000Z"}
def handle(route, request):
    url = request.url
    if 'coingecko.com' in url:
        if '/coins/markets' in url:
            m = re.search(r'ids=([a-z0-9-]+)', url)
            data = [coin(c) for c in COINS if (not m or c[0]==m.group(1))]
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(data), headers={'access-control-allow-origin':'*'})
        if '/market_chart' in url:
            days = int(re.search(r'days=(\d+)', url).group(1)); n = 60
            t0 = (NOW - days*86400)*1000
            pts = [[t0 + i*(days*86400000/n), 85000 + 6000*math.sin(i/8) + i*60] for i in range(n+1)]
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({"prices":pts}), headers={'access-control-allow-origin':'*'})
        if '/search' in url:
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({"coins":[{"id":"bitcoin","name":"Bitcoin","symbol":"BTC","market_cap_rank":1}]}), headers={'access-control-allow-origin':'*'})
    if 'finnhub.io' in url:
        if 'token=BADKEY' in url: return route.fulfill(status=401, body='{"error":"Invalid API key"}', headers={'access-control-allow-origin':'*'})
        sym = (re.search(r'symbol=([A-Z0-9.\-]+)', url) or [None, 'AAPL'])[1]
        base = 100 + (sum(map(ord, sym)) % 300)
        if '/quote' in url: body = {"c": base, "d": 1.25, "dp": 0.93, "h": base*1.01, "l": base*0.98, "o": base*0.99, "pc": base-1.25, "t": NOW}
        elif '/stock/profile2' in url: body = {"name": sym+" Inc", "marketCapitalization": 2500000, "ipo": "1980-12-12", "weburl": "https://www.example.com/", "country":"US"}
        elif '/stock/metric' in url: body = {"metric": {"peTTM": 28.4, "epsTTM": 6.1, "dividendYieldIndicatedAnnual": 0.5, "beta": 1.2, "52WeekHigh": base*1.2, "52WeekLow": base*0.7, "revenueGrowthTTMYoy": 6.2, "epsGrowthTTMYoy": 10.5, "netProfitMarginTTM": 24.3, "roeTTM": 150.2, "pbQuarterly": 40.1, "marketCapitalization": 2500000}, "series": {"annual": {"eps": [{"period":"2025-09-30","v":7.1},{"period":"2024-09-30","v":6.1},{"period":"2023-09-30","v":6.0},{"period":"2022-09-30","v":6.1}]}}}
        elif '/company-news' in url or '/news' in url: body = [{"headline": "Test headline about "+sym, "source": "Reuters", "url": "https://example.com/n1", "datetime": NOW-3600}]
        elif '/search' in url: body = {"count":1, "result":[{"description":"SNOWFLAKE INC","displaySymbol":"SNOW","symbol":"SNOW","type":"Common Stock"}]}
        else: body = {}
        return route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'access-control-allow-origin':'*'})
    return route.abort()
