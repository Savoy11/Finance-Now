import { STAKING_PROVIDERS, STAKING_DATA_LAST_VERIFIED } from '@/lib/data/stakingProviders'
import { FALLBACK_STALE_AFTER_DAYS } from '@/lib/server/stakingRates'
import { DISCOVERY_APY_MAX } from '@/lib/data/discoveryApy'
import { FUND_CATALOG, FUND_FEES_LAST_VERIFIED, YIELD_CHECK_AFTER_DAYS, YIELD_KIND_NAMES, YIELD_SHOWN_FOR_DAYS } from '@/lib/data/fundCatalog'
import { META_AS_OF, MONITORED_STABLECOINS } from '@/lib/data/stablecoinMeta'
import { COST_BENCHMARK_ER_PCT, COST_HORIZON_YEARS, COST_RETURN_PCT, PER_WHAT_IF_USD } from '@/lib/data/portfolioCosts'
import { YEARLY_AFTER_DAYS } from '@/lib/data/trackedPortfolioViews'
import { BOND_PROFILE_MIN_PCT, ISSUER_KIND_LABELS, MATURITY_BUCKETS } from '@/lib/utils/fundExposure'
import { EARNINGS_LOOK_AHEAD_DAYS, EARNINGS_SOON_DAYS } from '@/lib/data/earningsCalendar'

/**
 * "How our figures are worked out" (/about/data-methods, D163): the rules behind the figures
 * the app shows, for its readers. Owner, 2026-10-25: "I want these types of decision recorded
 * in the methodology page so users know how these figures are computed."
 *
 * Every count, name and date here is read from the code that applies the rule, so the page
 * cannot say one thing while the app does another; `dataMethods.test.ts` holds the rest. When a
 * decision changes how a figure is worked out, change its section here in the same pull request.
 */
export interface MethodSection {
  /** Anchor on the page. */
  id: string
  title: string
  /** When the rule as written was decided, if one decision dates it. */
  decided?: string
  paragraphs: string[]
  /** Short labelled lines, e.g. the kinds of yield. */
  items?: Array<{ term: string; text: string }>
}

const liveProviders = STAKING_PROVIDERS.filter((p) => !p.defunct).length

/** "Cities and states" → "cities and states", but "US Treasury" stays. */
const inSentence = (label: string) => (/^[A-Z]{2}/.test(label) ? label : label[0].toLowerCase() + label.slice(1))
const listed = (xs: string[]) => `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`

export const DATA_METHODS: readonly MethodSection[] = [
  {
    id: 'staking-terms',
    title: 'Staking minimums and lock-ups',
    decided: '2026-10-25',
    paragraphs: [
      'A minimum is the smallest amount a provider accepts. A lock-up is how many days a stake stays locked before you can withdraw it, and 0 means you can leave at once.',
      'For liquid staking, where you receive a token such as stETH that can be sold at any time, the lock-up is shown as 0 days. Where the provider’s own page gives a wait to withdraw through the provider instead, that wait is in the note beside the figure.',
      'Where a provider gives a range, the longest figure is shown and the range is quoted in the note.',
      `These figures are kept by hand for ${liveProviders} providers, from each provider’s own pages or, where those cannot be read, from search results quoting them, the provider’s public code repository, or the provider’s own contract settings read from its blockchain. The staking page says when the list was last checked as a whole (${STAKING_DATA_LAST_VERIFIED}). No provider is given a risk score or grade.`,
      'A staking total or an audit count is shown only where the provider itself publishes it. Where it publishes none, no figure is shown.',
      'A minimum the provider states only in dollars is shown in dollars, never converted into coins.',
    ],
  },
  {
    id: 'staking-rates',
    title: 'Staking rates',
    decided: '2026-11-11',
    paragraphs: [
      'A rate read from a provider’s or a data service’s live source is marked live. Every other rate is a stored estimate and is marked as an estimate, not a current reading.',
      `The Live Pools tab lists staking pools read from data services. A pool whose reported yield is above ${DISCOVERY_APY_MAX}% is left out, because no staking pool pays that much: it is a broken reading, or a yield paid in reward tokens. The tab says how many it left out and which.`,
      'A live source that reports a rate of 0%, or an implausibly high one, is treated as giving no reading: the stored estimate is shown instead, marked as an estimate, never a live 0%. A source can report 0 because it has stopped updating, not only because the rate is 0.',
      `Stored estimates that were measured from live sources carry the date they were measured, and are withheld once they are more than ${FALLBACK_STALE_AFTER_DAYS} days old; the rate is then shown as a dash.`,
      'Where a live source stops giving a usable reading for good, its stored figure can no longer be measured again. It is then kept as an undated estimate, marked as an estimate like the others, rather than given a new date it was not read on.',
      'A coin’s own page says how many providers in the staking catalog stake that coin itself, and how many of their rates are live, counted by the same rule the Staking page lists them by: providers still operating, staking the coin itself rather than paying a governance token or a lending yield. It gives no rates and puts no provider first.',
      'Every rate that is not live says where it came from and how old it is. A stored estimate measured from a live source gives the date it was measured. One that was never measured, because no source the app can read publishes it, is kept and says it has no measured date. A rate worked out from another live reading, such as an exchange’s Ether rate from Lido’s, says so. The catalog’s own rates, used where no live source is meant to exist, carry the date the catalog was compiled. That compile date is never given to a stored estimate.',
    ],
  },
  {
    id: 'fund-yields',
    title: 'Fund yields',
    decided: '2026-10-25',
    paragraphs: [
      'Yields change often, so every fund’s yield has a link beside it to the fund’s own page, which has the current figure. To see a fund’s current yield, follow that link.',
      'A yield is shown here only where the fund’s own website allows its figures to be read and shown, and only as read from that page, with the date the page gave. It may have changed since that date. Where the website does not allow it, or the yield has not been read yet, no figure is shown, only the link.',
      `Each shown yield is re-read once a quarter: it falls due ${YIELD_CHECK_AFTER_DAYS} days after its date. If it has not been re-read ${YIELD_SHOWN_FOR_DAYS} days after its date, it is no longer shown, and the link remains.`,
      'A shown yield is one of three kinds, and each is labelled as what it is, never as another:',
    ],
    items: [
      { term: YIELD_KIND_NAMES.trailing.label, text: 'income the fund paid out over the past 12 months, as a percent of its price.' },
      { term: YIELD_KIND_NAMES.sec.label, text: 'what the fund’s holdings earned over the last 30 days, after fees, as a yearly rate. For a bond fund it can differ from the 12-month figure by a point or more.' },
      { term: YIELD_KIND_NAMES.effective.label, text: 'the figure a fund’s own page gives under that name, used where the page gives no SEC yield.' },
    ],
  },
  {
    id: 'fund-assets',
    title: 'Fund net assets',
    paragraphs: [
      'For an ETF, the figure is that fund’s own net assets; for a Vanguard ETF, the ETF share class’s own figure. For a mutual fund, it is the whole fund, every share class together, since one share class holds only part of it.',
      'A figure taken from the fund’s SEC filing shows the filing’s date. A few trusts report only the fair value of what they hold; those are labelled “holdings at fair value”, which is close to net assets and not the same figure. A figure with no date is approximate and marked ≈.',
      'For a fund outside the catalog, its size and the trust that filed for it come from the SEC’s quarterly N-PORT data set, which covers about 25,000 fund tickers. That data set reports every share class of a fund together, so the figure is labelled “fund net assets, all share classes” and can be several times one ETF’s own size. It shows when it was built, and may be months old.',
    ],
  },
  {
    id: 'stock-pe-yield',
    title: 'Stock P/E and dividend yield',
    decided: '2026-10-25',
    paragraphs: [
      'A stock’s P/E is its price divided by its earnings per share for its latest fiscal year (diluted, or basic where the company reports no diluted figure). Its dividend yield is the dividends per share for that same fiscal year divided by its price. Both per-share figures come from the company’s own SEC annual report, and each figure shows the fiscal year it is for.',
      'The price is always the live quote. With no live quote, the P/E and yield show a dash and say why: no stored price is used.',
      'If a company’s share count has changed by a split’s worth since that fiscal year, as after a stock split, its per-share figures for that year are in the old shares and the price is in the new. Its P/E and yield then show a dash until its next annual report, and are never adjusted by a guessed ratio.',
      'A dividend counts only when it is for the same fiscal year as the earnings, so a dividend a company has since stopped is never shown as a current yield. A company that lost money shows “Loss” for its P/E. Where the SEC data has no usable figure, the page shows a dash, never a guess. A per-share figure above $100,000 is taken for an error in the filing’s data and not used: the largest real ones, Berkshire Hathaway’s class A shares, earn tens of thousands of dollars each. A link beside each figure opens the company’s SEC filings.',
    ],
  },
  {
    id: 'stock-market-cap-beta',
    title: 'Stock market cap and beta',
    decided: '2026-10-25',
    paragraphs: [
      'A stock’s market cap is its shares outstanding, from the cover page of the company’s latest SEC filing, multiplied by the live price. The figure shows the date of the share count. Without a live price there is no market cap. A company with more than one class of stock reports a share count for each class, so no single count is available and its market cap shows a dash.',
      'A stock’s beta is worked out on its own page from one year of daily closing prices, against the SPDR S&P 500 ETF (SPY): how much the stock’s daily returns have moved with the market’s. It is a measure of the past year, not a forecast. Where the only prices available are not adjusted for stock splits, no beta is worked out, since a split would read as a single day’s move. It is not shown in lists or screens, which would need a year of prices for every stock at once.',
    ],
  },
  {
    id: 'stock-quarters',
    title: 'A stock’s last eight quarters',
    decided: '2026-11-12',
    paragraphs: [
      'A stock’s page shows the company’s revenue, net income and earnings per share for each of its last eight quarters, from the quarterly (10-Q) and annual (10-K) reports it files with the SEC. Where a later report restates a quarter, the later figure is used. Earnings per share are diluted, or basic where the company gives no diluted figure, and a quarter is only compared with a year-earlier quarter of the same kind.',
      'Companies file no separate report for the fourth quarter of their fiscal year. Its revenue and net income are worked out as the full year in the annual report less the first nine months, which the third quarter’s report gives as one figure, or less the first three quarters added up; such a figure is marked. Both figures must come from the same line of the company’s accounts, or none is worked out. Nor is one worked out when the two may be on different bases: when a report filed between them changed any of that line’s figures by more than half a percent (an annual report that restates the year before after selling or spinning off a business, say), or when the result for revenue comes to zero or below. That quarter shows a dash and says why. The fourth quarter’s earnings per share are not worked out this way, because the number of shares changes during the year, so they show only where the company filed them.',
      'Each quarter shows its change from the same quarter a year earlier, as a percent of the earlier figure. Where that figure was a loss or zero, no percent is shown, since a percent of a loss means nothing. A company that files no quarterly reports, as most companies based outside the US do, shows that it has none. The stock’s P/E and dividend yield stay on its latest full fiscal year.',
    ],
  },
  {
    id: 'earnings-dates',
    title: 'Earnings dates',
    decided: '2026-11-08',
    paragraphs: [
      'A company’s earnings date comes from Financial Modeling Prep’s earnings calendar first. Alpha Vantage’s earnings calendar, read once a day and covering the next three months, fills in a company Financial Modeling Prep does not list, and every company when Financial Modeling Prep is not available. Where both list a company, Financial Modeling Prep’s date is the one shown, so one company never shows two dates. Each date names the calendar it came from.',
      `Every date is expected, not confirmed: companies often confirm the date late, and can move it. “Today” is counted in New York, where the US market is. A stock’s page shows its first expected report in the next ${EARNINGS_LOOK_AHEAD_DAYS} days, or says none is listed; a watchlist marks a stock whose report falls in the next ${EARNINGS_SOON_DAYS} days.`,
    ],
  },
  {
    id: 'stock-list',
    title: 'Which stocks the Stock Registry lists',
    decided: '2026-12-05',
    paragraphs: [
      'The Stock Registry is one list: every common stock that the SEC’s own list of companies, tickers and exchanges names on the New York Stock Exchange or Nasdaq. It needs no data subscription and is refreshed daily. Until 2026-12-05 the page also offered a hand-kept list of 79 large US companies; that list remains as reference data behind the app’s descriptions and hand-checked sectors, but the page shows every stock.',
      'The list leaves out tickers listed on other exchanges or traded over the counter; preferred shares, warrants, units and rights, which are told apart by the form of their ticker; and funds and exchange-traded trusts, meaning tickers the app already knows as funds and names that say ETF, ETN or Fund. A few closed-end funds or trusts that file reports the way companies do may remain. The page says how many tickers it left out, and why.',
      'Earnings and dividends per share, and shares outstanding, come from each company’s SEC filings by the same rules as P/E and yield above, and the list can be screened and sorted on them across every stock. Price, market cap, P/E, yield and trailing returns need a live quote, so they are worked out only for the 50 stocks on screen, and the list is never sorted or screened on them: a sort that had seen fifty stocks would order them as though it had seen every one. Where a company lists more than one class of shares, its per-share figures are the company’s own and may be stated for one class only, and the row says so.',
    ],
  },
  {
    id: 'stock-sectors',
    title: 'A stock’s sector',
    decided: '2026-12-05',
    paragraphs: [
      'A stock’s sector comes from the industry code on the company’s own SEC registrant record — the Standard Industrial Classification the SEC files the company under. Those codes are read in bulk from the SEC’s published company records, dated on the page, never one request at a time, and grouped by a fixed, hand-kept table into the app’s eleven sector names. The SEC’s own title for the code is shown as the company’s industry.',
      'The 79 hand-checked companies keep their hand-assigned sector, because a filing code cannot always match how the market classes a company: internet platforms file under computer services, and payment networks under business services, so by code alone Alphabet would read as technology rather than communication services. For every other company the code’s grouping is shown as what it is. A company whose record carries no code — many investment companies do not — is shown under Other, never guessed from its name.',
    ],
  },
  {
    id: 'asset-performance',
    title: 'Historic performance',
    decided: '2026-12-05',
    paragraphs: [
      'Each asset’s page shows how it has moved over standard windows — one, three and six months, the year so far, and one, three and five years. Every figure is the percent change of the latest closing value against the value at the window’s start: the latest value on or before that date, and only within fourteen days of it. A window the series does not honestly cover shows a dash — a three-year figure is never measured from a younger series’ own start, and a series whose latest value is more than fourteen days old shows no figures and says why.',
      'What the closes are, and where they come from, differs by asset and is said under each card. A coin’s come from the crypto chart sources, daily up to a year and weekly beyond. A stock’s or fund’s are dividend- and split-adjusted daily closes from the trailing-returns providers, measured in trading days; a fund page’s card is worked out from market prices and is separate from the fund’s own reported returns further down the page. A commodity’s or the Dollar Index’s come from the same providers as its chart, so with no provider key the card says so instead of showing figures. A currency pair’s come from the European Central Bank’s daily reference rates. A Treasury yield is not a price, so its card shows the change in the yield itself over each window, in basis points, and says it is a change in level, not a return.',
    ],
  },
  {
    id: 'fund-costs',
    title: 'Fund costs',
    paragraphs: [
      `Expense ratios for all ${FUND_CATALOG.length} funds are checked against each fund’s own SEC filings; the oldest check still standing is from ${FUND_FEES_LAST_VERIFIED}. Where the issuer waives part of the fee, the figure is the fee paid today.`,
      'A sales charge (load) is included in the Fee Drag projection only once its rate is verified from the prospectus. An unverified load is named in words and left out of the figures, which then understate the cost, and the page says so.',
      `A portfolio's costs card adds these expense ratios up across the funds it holds: the expense ratio weighted by value, what it costs in dollars a year, and what it costs over ${COST_HORIZON_YEARS} years against a ${COST_BENCHMARK_ER_PCT}% index fund at ${COST_RETURN_PCT}% a year before fees, worked out as the fund pages work it out. On a tracked portfolio the dollars are the funds' values at live prices, and a fund with no live price is left out and named; a front-end sales charge is paid once at purchase, so on funds already held it is not counted as a cost still to come, and the card says so. On a what-if portfolio, which stands for a purchase, verified sales charges are included. A what-if portfolio has no real dollars, so its costs are shown per ${PER_WHAT_IF_USD.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} invested in its mix. Stocks and coins held directly carry no expense ratio. The card shows figures only: it sets no threshold and gives no warning.`,
      'A fund page also states the fee range of its category: the cheapest and dearest expense ratio across the catalog’s funds in that category, with the count of funds the range covers. It is the smallest and largest of those checked figures, nothing more — no average, no percentile, and no judgment of where the fund sits. The range covers this app’s catalog, a selection, not the whole market, and the page says so. The funds listed beside it are in alphabetical order by ticker, never ordered by fee, size or return.',
    ],
  },
  {
    id: 'bond-duration',
    title: 'Bond fund duration',
    paragraphs: [
      'A bond fund’s duration comes from its own quarterly holdings filing (Form N-PORT): the sum of its holdings’ dollar value of one basis point (DV01), as a positive number, divided by the fund’s net assets, times 10,000. A fund whose filing has no interest-rate section shows no duration. The filing read is the one covering the newest period, not simply the newest filing — an amendment of an old quarter filed recently is never taken for a new reading — and that rule also decides which filing the fund page’s holdings and country splits come from.',
      'The bond fund explorer on Bonds & Rates shows the same figure for every catalog bond fund at once, read in bulk offline by the same rule and dated by each fund’s filing. The bulk read’s own date is shown with the table.',
    ],
  },
  {
    id: 'bond-index-yields',
    title: 'Bond index yields (effective yield and yield to worst)',
    decided: '2026-12-23',
    paragraphs: [
      'The index yields on Bonds & Rates are the ICE BofA bond indices’ own published figures, read through FRED, the Federal Reserve Bank of St. Louis’s data service, one reading per working day, each dated by its own observation. Nothing is computed here: effective yield is the index’s average yield on its own annualization convention, and yield to worst assumes each bond’s least favorable allowed redemption. They describe baskets of bonds, not any fund’s share price.',
      'No free index series publishes municipal bond yields, so the municipal rows show only what the muni funds themselves report. A fund’s own yield to maturity and yield to worst are published by its issuer and are not shown here — each row links the fund’s page instead.',
    ],
  },
  {
    id: 'fund-countries',
    title: 'Where a fund invests',
    decided: '2026-11-08',
    paragraphs: [
      'A fund’s countries and currencies come from its own quarterly holdings filing (Form N-PORT), the same filing as its holdings and its stock, bond and cash mix. Each holding’s share of the fund’s net assets is added up under the country the fund reports for the company or government that issued it, and under the currency the holding is bought in. A country is where the issuer is based, not where a company sells, and it can differ from the currency. A holding whose filing leaves a field blank, or writes “N/A” as swaps do, is left out rather than guessed, and each split says how much of the fund it covers. Nothing is rescaled to 100%.',
      `For a fund whose bonds are at least ${BOND_PROFILE_MIN_PCT}% of its net assets, the line at which the form itself asks for interest-rate risk, the bonds are also split by the kind of borrower the filing names (${listed(Object.values(ISSUER_KIND_LABELS).map(inSentence))}) and by when they are repaid, counted in calendar years from the filing’s report date: ${listed(MATURITY_BUCKETS.map((b) => b.label.toLowerCase()))}. A bond with no repayment date, or one already past it, is left out of that split. The filing gives no credit ratings, so there is no split by bond quality.`,
      'Across a portfolio, on the Look-through tab and on a tracked portfolio, each fund’s country split is weighted by the fund’s share of the portfolio and added up. Stocks and coins held directly are left out and their share named, since the app records no home country for them outside a fund’s filing; so is a fund whose own filing is not available.',
      'A fund that files no N-PORT, such as a unit investment trust like SPY, shows none of this.',
    ],
  },
  {
    id: 'fund-returns',
    title: 'A fund’s returns and money in and out',
    decided: '2026-11-11',
    paragraphs: [
      'A fund’s returns are the ones it reports itself, in its quarterly Form N-PORT filing with the SEC: the total return of each share class for each of the three months the filing covers. The form asks for them worked out by the method Form N-1A sets for the returns in a fund’s prospectus, so each month’s figure counts the fund’s payouts, such as dividends, and not just the change in price. The page shows the return of the share class whose ticker it is, and never another class’s in its place.',
      'The 12-month return compounds twelve of those monthly returns, each on the last. It is shown only when the filings read give every one of the twelve months up to the newest; if a quarter is missing or a month is not given, there is no 12-month figure, rather than one worked out from fewer months. Where a fund filed a correction for a quarter, the later filing is used.',
      'Money in and out is from the same filing, for each of its three months and for the whole fund, every share class together: the value of shares the fund sold, of shares issued to holders who reinvested their payouts, and of shares it bought back, as the fund filed them. The net is the first two less the third, and the three months’ net is shown as a share of the fund’s net assets on the filing’s date. For an exchange-traded fund, shares are created for and bought back from large dealers, not sold to individual investors, who trade on the exchange.',
      'Funds file N-PORT about 60 days after each quarter ends, so these figures are two to four months old, and the page names the months they cover. They are not used anywhere that sets one fund beside another, since each fund’s filing ends on a different month. A fund that files no N-PORT, such as SPY or GLD, shows none of this.',
    ],
  },
  {
    id: 'crypto-charts',
    title: 'Crypto charts and the crypto scanner',
    decided: '2026-10-13',
    paragraphs: [
      'Charts use price candles (open, high, low, close) where they can. Where candles are missing for a range, or come only as 4-day candles, the chart uses daily closing prices instead, from DefiLlama, with Coin Metrics as a backup.',
      'On closing prices the chart draws a line and offers only the indicators that need nothing but a close. Patterns, support and resistance, key levels and the signal summary need highs and lows, so they are left out, and the page says so.',
      'The crypto scanner and the multi-timeframe view read closing prices for every coin, so they run only the setups and signals that a close can feed. Stablecoins are not scanned, since a price held at a peg makes those setups meaningless.',
    ],
  },
  {
    id: 'stablecoin-reserves',
    title: 'Stablecoin reserves',
    decided: '2026-11-05',
    paragraphs: [
      `The Reserve Monitor follows ${MONITORED_STABLECOINS.length} stablecoins. Each coin’s supply in circulation is read live from DefiLlama. Each coin is matched by its own identifier, never by its ticker, because several coins share a ticker; a coin that cannot be matched is named as not found rather than quietly left out.`,
      `The auditor, the date of the latest report, the backing ratio and the reserve mix come from each issuer’s own reports, kept by hand and last checked as a whole on ${META_AS_OF}. Where the issuer’s report itself could not be read, the figure is taken from search results, news reports or stablecoin trackers quoting that report, and carries the date of the report it quotes. These figures are not live.`,
      'A backing ratio is the assets held against the coins issued. Where no current source confirms one, none is shown, and the coin reads “not disclosed”. No stablecoin is given a risk score or grade.',
      'The legacy Frax Dollar (FRAX) and Frax USD (frxUSD) are separate coins. The legacy coin has no $1 guarantee and publishes no reserve report, so it shows none. The alert bell checks frxUSD against $1, not the legacy coin.',
      'A coin’s supply change over 1, 7 and 30 days is its circulating supply now against DefiLlama’s figure for a day, a week and a month earlier, as a percent. A fall means more coins were redeemed than issued. It is shown as a figure only: no alert rings on a fall. The split by blockchain is each chain’s share of the coin’s supply summed across its chains, which can differ slightly from the headline total.',
    ],
  },
  {
    id: 'stablecoin-peg-history',
    title: 'Stablecoin peg history',
    decided: '2026-11-24',
    paragraphs: [
      'For each dollar-pegged coin the Reserve Monitor follows, the Monitor and the coin’s own page show how the coin’s price has sat against $1 over the last 90 days: the largest move from $1 and the day it happened, how many daily readings were more than half a percent from $1, and the readings as a small chart.',
      'The readings are DefiLlama’s one price per day — not exchange closing prices. The move from $1 is the reading minus one dollar, as a percent. A day the feed carries no reading for a coin is left out and the counts say how many days were covered; a missing day is never read as $1.',
      'A coin pegged to something other than the dollar gets no history here: the readings are dollar prices, so its distance from its own peg cannot be read from them, and the coin is named as excluded rather than given a wrong figure. Figures and dates only: no grade, no word like “stable”, and no alert rings on any of it.',
    ],
  },
  {
    id: 'defi-protocol-value',
    title: 'A DeFi coin’s protocol value locked',
    decided: '2026-11-24',
    paragraphs: [
      'Some coins govern a DeFi protocol — software holding deposits people can check on the blockchain. For those coins, the coin’s page shows the value locked in that protocol, its change over 24 hours and 7 days, and what kind of protocol it is, from DefiLlama’s protocol feed.',
      'A protocol usually appears in that feed as several entries — its versions and products — so the figure shown adds the entries that belong to the protocol, matched by a hand-kept list, never by name or ticker. The change is worked out from each part’s own change: a part’s value a day ago is its value now divided by one plus its change, and the whole’s change compares today’s total with that total. If any counted part reports no change, none is shown for that window. The kind shown is the largest part’s.',
      'The figure measures the protocol, not the token, and the page says so: the token’s price is not a claim on that value. A coin whose protocol the feed carries no dependable value for shows nothing rather than a wrong figure.',
    ],
  },
  {
    id: 'stock-ownership',
    title: 'Who holds a stock',
    decided: '2026-11-24',
    paragraphs: [
      'A stock’s page shows the company’s own share split — shares issued, shares the company holds back itself (treasury shares), and shares in the market — each read from the company’s SEC filings with its own filing date, since the three are not always reported on the same day. A company that cancels the shares it buys back has no treasury shares to report, and the page says that rather than showing a blank. The treasury figure as a share of issued shares is worked out here: treasury divided by issued.',
      'Below that sits what professional investment managers reported holding. US managers over a size threshold must report their holdings to the SEC each quarter (Form 13F), and the page adds those reports up: total shares reported, how many managers, and the largest ten. The percent shown is that total divided by the company’s own count of shares in the market. The totals are as managers filed them — a share lent into a short sale is counted by two managers at once, and a parent firm and its subsidiary can each report the same shares — so the total can honestly top the company’s own count, and the page says so. Reports cover a quarter end and arrive up to 45 days later. When the company’s share count has moved by a split’s magnitude since its last annual report — the same signal that withholds P/E and dividend yield — the quarter’s reported shares and today’s count may not be in the same units, so the shares still show but no percent is worked out between them until the next annual report. The page also shows what changed since the quarter before: the prior quarter’s total and manager count, and the managers whose filed stakes grew or shrank the most, with those that appeared or left — both quarter-end dates stated, each manager’s name linking to its own SEC filings. The same split signal withholds the whole comparison, and a stock whose security identifier was not in the prior quarter’s filings says so instead of comparing — “every holder is new” would describe the identifier, not buying.',
      'A second list shows which of the funds this app tracks hold the stock, from each fund’s own portfolio filing (Form N-PORT), with each figure dated by that filing. Funds beyond this app’s catalog are not counted, and the list says how many funds were read. The figures cover every NYSE and Nasdaq common stock on the SEC’s own listing file — the same list the app’s stock search uses. The two lists are joined to the stock through its security identifier (CUSIP), worked out from the filings themselves: an identifier counts only when at least two independent fund companies’ filings agree on it under the same company name at a consistent per-share price, and a stock whose identifier cannot be settled that way shows no figures rather than guessed ones.',
    ],
  },
  {
    id: 'coin-supply',
    title: 'Coin supply and price history',
    decided: '2026-11-07',
    paragraphs: [
      'A coin’s page shows its circulating, total and maximum supply, its fully diluted value, its price change over 7 and 30 days, and how far below its all-time high it trades, all as CoinGecko reports them. A coin with no maximum in CoinGecko’s data shows “None listed”.',
      'The share of the maximum supply circulating is worked out here: circulating supply divided by maximum supply. Where CoinGecko’s circulating figure is above its maximum, the two disagree and no share is shown.',
    ],
  },
  {
    id: 'treasury-yields',
    title: 'Treasury yields',
    decided: '2026-11-07',
    paragraphs: [
      'Treasury yields come from the US Treasury’s official daily par yield curve. It is published once a day, so these yields show no change during the day.',
      'Their history is the same curve’s, one reading a day; over five or ten years each week’s last reading is drawn. Because there is only one figure a day, the technical-analysis page draws a yield as a line and offers only what reads closing figures, and the scanner counts only those readings.',
      'Expected inflation at a maturity is the ordinary par yield minus the Treasury’s inflation-protected (real) par yield at the same maturity, both from the same day. The Treasury publishes real yields at 5, 7, 10, 20 and 30 years, so expected inflation is shown only at those. It is what the bond market prices in, not a forecast of ours.',
    ],
  },
  {
    id: 'yield-gaps',
    title: 'The gaps between long and short yields',
    decided: '2026-11-11',
    paragraphs: [
      'The two gaps are the 10-year Treasury yield minus the 2-year, and minus the 3-month, in percentage points, each worked out the same way from each day’s official par yield curve, today’s included. Below zero, short-term yields are above long-term ones, which is called an inverted curve. Exactly zero is not counted as below zero.',
      'A stretch below zero is a run of daily readings below zero, however short: a single day counts as one. Stretches are always worked out from every day’s reading, even where the chart, over five or ten years, draws only each week’s last. A gap of more than ten days between readings, which only a year’s file that could not be read would leave, ends a stretch, and the dates beside it then say “on or before” or “or later”.',
      'Each gap also says where it stands now: the stretch below zero it is in, or the last one before. To date that stretch whatever period is shown, earlier years are read, one at a time and up to ten years back, until its start is found. A gap not below zero in those ten years says so. These are figures from the Treasury’s own curve, not odds, a signal or a forecast.',
    ],
  },
  {
    id: 'currency-pairs',
    title: 'Currency pairs',
    decided: '2026-11-07',
    paragraphs: [
      'A currency pair shows a live quote where our quote source has one. Where it has none, it shows the European Central Bank’s euro reference rate for the day, marked “ECB” with its date. The Bank publishes these once a working day, around 16:00 Central European Time, for information only; they are not a price anyone can deal at.',
      'The Bank publishes every currency against the euro. A pair without the euro is worked out from two of those rates on the same day: one unit of the first currency, in the second, is the second currency per euro divided by the first currency per euro. So USD/JPY is the yen per euro divided by the dollar per euro. The change shown beside an ECB rate is since the Bank’s previous working day.',
      'Each pair’s chart is the same daily rates; over five or ten years each week’s last rate is drawn. Because there is only one figure a day, the technical-analysis page draws a pair as a line and offers only what reads closing figures, and the scanner counts only those readings. The Dollar Index is ICE’s index, which the Bank does not publish, so it has no such rate.',
    ],
  },
  {
    id: 'economic-cycle',
    title: 'Economic-cycle readings',
    decided: '2026-12-16',
    paragraphs: [
      'The 12-month inflation figure is worked out here from the Consumer Price Index for All Urban Consumers, using the unadjusted index, as the Bureau of Labor Statistics’ own headline figure is: a month’s index divided by the same month’s a year earlier, less one. The unemployment rate and quarterly GDP growth are shown as the BLS and the Bureau of Economic Analysis publish them, never recomputed.',
      'The Fed’s target-range decisions are copied by hand from the Federal Reserve Board’s own press releases, with the date the whole table was last checked shown on the page. Every scheduled meeting’s outcome since 2022 is listed, holds included, because a hold is a decision too.',
      'The cycle page gives no verdict on which phase the economy is in: its diagram is the textbook shape with no marker for today, because recessions are dated only in hindsight, sometimes more than a year after the fact. Its record of named past periods states what happened, each figure with its source and date, and the index moves are worked out from the dated closing levels shown beside them. None of it is a forecast.',
    ],
  },
  {
    id: 'tracked-gains-income',
    title: 'Tracked portfolios: gains and income',
    decided: '2026-11-10',
    paragraphs: [
      'Gains on a tracked portfolio are worked out first in, first out: a sale uses up the oldest units first. They are plain differences between what was paid and what was received, and no tax rule is applied to them.',
      'The Sales list shows each sale with the purchases it used up, grouped by the calendar year of the sale. For each purchase it gives the date it was bought, the date it was sold, the days between them, what that part cost with its share of the purchase fee, and its share of what the sale brought in after the sale’s fee. A year’s gain is the sum of its sales, and every year together adds up to the Realized figure. A starting position entered with no date shows “Date not entered” and no days held. Units are those held at the sale, after any split. Cash paid instead of a fraction of a unit on a split appears as the small sale it is. Units sold with no purchase recorded are listed with what they brought in, and left out of every gain. Units moved out are not sales, so they are listed apart and counted in no total. The list is for checking against a broker’s statement: it is not a tax form, and it does not sort sales into short- and long-term. Every amount is worked out exactly and rounded to the cent only when shown, each on its own, so shown amounts can add up to a cent away from a shown total. The download gives the same rows, rounded the same way.',
      'Income received is shown apart from the gains. Cash income, such as a dividend, interest or a fund distribution, is the amount you enter; no units move. Units received as income, such as a staking reward or a dividend paid in shares, count as income at their value on the day, as you enter it, and that value is also what they cost. So a later sale of those units shows only what was gained after they arrived.',
      '“In the last 12 months” counts income received from the same date a year earlier up to today. A file imported from a broker is read the same way: a dividend, interest or distribution row is cash income from the file’s amount, and a staking reward row is units received at the file’s price that day.',
    ],
  },
  {
    id: 'tracked-return-mix',
    title: 'Tracked portfolios: return, mix and drift',
    decided: '2026-11-07',
    paragraphs: [
      'The return on a tracked portfolio is money-weighted. It is the yearly rate at which every amount you put in, from the day you put it in, would grow to what you took out plus what you hold now. Money in is each purchase and each transfer in, a starting position included, at what it cost with its fee. Money out is each sale, after its fee, and each cash income payment. Units received as income and splits move no money, and a cancelled trade is left out.',
      `It is shown as a yearly rate only once the first money put in is ${YEARLY_AFTER_DAYS} days old. Before that, or when the starting position has no date, the plain total return is shown: what you hold now plus what you took out, less what you put in, as a share of what you put in. No figure is shown while any holding has no live price, since a holding is never valued at its cost, or after a transfer out, since the app does not know what the units moved out were worth.`,
      'How a tracked portfolio’s money splits, and what its funds hold, are shares of the live value of the holdings that have a live price. Any holding without one is named and left out. The Portfolio Builder’s drift check reads a tracked portfolio the same way, each holding by its share of the live value; it names every holding left out, however little it cost, because what it cost says nothing about what it is worth now, and the buy and sell amounts are worked out without it. The Daily Brief is sent only the names of the holdings, never how much is held or what it cost.',
      'Beside the return, a tracked portfolio can show what the same money would be worth had each amount gone into one broad index fund the reader picks from a short list. Each amount put in buys, and each amount taken out sells, at that fund’s closing price on or after its date, with the fund’s payouts reinvested (its dividend-adjusted closing prices), and what remains is valued at the newest close; the same yearly-rate arithmetic prices the path. The fund path shows a per-year rate only while the portfolio’s own return shows one — before the first money is a year old both sides show the plain total return, so a short path is never annualized beside one that is not. Two figures are shown side by side with this method; no word judges the difference. No figure is shown when an amount has no date, when the fund’s available history starts after the first money went in (nothing is guessed backwards), when the history available does not include the fund’s payouts, or when an amount taken out is more than the replayed path would have held that day.',
    ],
  },
  {
    id: 'rechecks',
    title: 'How figures are re-checked',
    decided: '2026-10-25',
    paragraphs: [
      'Figures kept by hand are re-checked on a schedule. At the start of each quarter, a report lists every such figure with the date it was read and when it is due: each shown fund yield, each fund’s net assets, and every hand-kept table, such as staking terms. It also lists every stock whose SEC figures have not moved to a newer annual report when one is due, or that have none.',
      'A figure is re-read from its own source, and a change is applied only after it has been checked. Where the source itself cannot be read and the figure is taken from another site quoting it, that table’s section above says so, as the staking and stablecoin sections do. Each table’s page says when it was last checked.',
    ],
  },
  {
    id: 'bond-ladder',
    title: 'Bond ladders, auctions, CDs and annuity quotes',
    decided: '2026-12-22',
    paragraphs: [
      'A ladder rung priced as a Treasury reads the official daily par yield curve. A horizon that lands on a published maturity shows that published yield; one between two published maturities shows a straight line between them, and is labeled interpolated. No figure is extrapolated outside the curve.',
      'A CD rung shows the FDIC\u2019s monthly national average deposit rate for the exact term, with its date — an average across all insured banks, which usually sits below actual offers, and the page says so. A term the FDIC does not publish shows no figure; a figure between two published terms is never worked out. The FDIC\u2019s own source line travels with every figure, which is copied by hand from the monthly publication, never fetched.',
      'A fund rung shows the fund and its expense ratio and no yield, under the same rule as every fund yield: a yield is shown only where the fund\u2019s own site allows it to be read. A rate the reader types replaces any published figure and is labeled as typed.',
      'The ladder\u2019s average rate is weighted by amount over the rungs that have a figure, and the page says what share of the money those rungs are. Auction figures are the Treasury\u2019s own published results: a bill\u2019s coupon-equivalent investment rate, a note or bond\u2019s high yield, a TIPS real yield, a floating-rate note\u2019s discount margin — each labeled as its own kind.',
      'The individual-Treasuries list shows one row per outstanding security, built from the Treasury\u2019s own per-auction records: a reopened bond\u2019s auctions collapse into one row, and the figure shown is what its latest completed auction set, dated by that auction\u2019s own day. It is not today\u2019s market yield — a bond bought on the secondary market trades at today\u2019s price — and the page says so. A security announced but not yet auctioned is listed with no figure rather than left out.',
      'Savings-bond rates are copied by hand from the Treasury\u2019s pages with the period they apply to; the pages are not read by software, under their own terms.',
      'An annuity quote\u2019s implied payout rate is the quoted yearly payments divided by the premium. It is not a yield — part of each payment is the premium coming back — and every surface showing it says so. The Treasury yields shown beside it are labeled as a different kind of figure, and the page draws no comparison verdict.',
      'A mutual fund\u2019s minimum investment is read from the fund\u2019s own prospectus, with the filing named. An ETF has no stated minimum, because it is bought by the share; a minimum that has not been read is said in words, never shown as zero.',
    ],
  },
  {
    id: 'missing-prices',
    title: 'When there is no live price',
    paragraphs: [
      'When no live quote is available for a stock, the page shows a dash, as it does for commodities, currencies and rates. For a fund it shows a stored reference price tagged “ref”. Figures that need a live price say so instead of showing a number. No price is ever made up to fill a gap.',
      'A commodity page has no live price for the contract itself, so it lists the funds that hold the commodity, each with its own live share price and its change since the previous close, under the fund’s name. Those are the funds’ prices, not the commodity’s: a fund’s fees, how it holds the commodity and the gap between its share price and what it holds can make its day differ. A fund’s stored reference price is never shown there.',
    ],
  },
]
