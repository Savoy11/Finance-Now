import { describe, it, expect, vi, afterEach } from 'vitest'
import { parseNportReport, parseNportFilingsAtom, parseNportRateRisk, parseNportReturns, parseNportFlows } from '../nport'

// The N-PORT primary_doc.xml and browse-edgar Atom parsers are regex-based:
// malformed input must degrade to fewer/empty rows, never an uncaught throw,
// because one bad filing would otherwise 503 a diff that other filings could
// still serve.

const sec = (inner: string) => `<invstOrSec>${inner}</invstOrSec>`

const APPLE = sec(`
  <name>Apple Inc</name>
  <cusip>037833100</cusip>
  <identifiers>
    <isin value="US0378331005"/>
    <ticker value="aapl"/>
  </identifiers>
  <balance>1200.5</balance>
  <valUSD>250000.75</valUSD>
  <pctVal>6.53</pctVal>
  <assetCat>EC</assetCat>
`)

describe('parseNportReport', () => {
  it('reads a holding name as text, not as escaped XML', () => {
    const report = parseNportReport(`
      <edgarSubmission><invstOrSec><name>Eli Lilly &amp; Co</name><title>ELI LILLY &amp; CO</title><pctVal>1.2</pctVal></invstOrSec></edgarSubmission>
    `)
    expect(report.holdings[0].name).toBe('Eli Lilly & Co')
  })

  it('extracts as-of date, identifiers, balance, value, and weight', () => {
    const report = parseNportReport(`
      <edgarSubmission>
        <genInfo><repPdDate>2026-03-31</repPdDate></genInfo>
        ${APPLE}
      </edgarSubmission>
    `)
    expect(report.asOf).toBe('2026-03-31')
    expect(report.holdings).toHaveLength(1)
    expect(report.holdings[0]).toEqual({
      ticker: 'AAPL', // uppercased
      name: 'Apple Inc',
      cusip: '037833100',
      isin: 'US0378331005',
      balance: 1200.5,
      valueUsd: 250000.75,
      pctVal: 6.53,
      assetCat: 'EC',
      country: null,
      currency: null,
      issuerCat: null,
      maturity: null,
    })
  })

  // NT9: assetCat is what the fund's stock/bond/cash mix is derived from.
  it('nulls assetCat when the filer omits it, and normalizes case', () => {
    const report = parseNportReport(`
      <edgarSubmission>
        <genInfo><repPdDate>2026-03-31</repPdDate></genInfo>
        ${sec('<name>No Category</name><pctVal>1</pctVal>')}
        ${sec('<name>Lowercase</name><pctVal>1</pctVal><assetCat> dbt </assetCat>')}
      </edgarSubmission>
    `)
    expect(report.holdings[0].assetCat).toBeNull()
    expect(report.holdings[1].assetCat).toBe('DBT')
  })

  it('nulls out EDGAR sentinel and invalid identifiers', () => {
    const report = parseNportReport([
      sec('<name>Bond A</name><cusip>N/A</cusip><pctVal>1</pctVal>'),
      sec('<name>Bond B</name><cusip>000000000</cusip><pctVal>1</pctVal>'),
      // Digits and over-long strings fail the ticker shape check
      sec('<name>Odd</name><identifiers><ticker value="123ABC"/></identifiers><pctVal>1</pctVal>'),
    ].join(''))
    expect(report.holdings.map((h) => h.cusip)).toEqual([null, null, null])
    expect(report.holdings[2].ticker).toBeNull()
  })

  it('falls back to title, then Unknown, for the name and null for missing numbers', () => {
    const report = parseNportReport(
      sec('<title>Repo Agreement</title>') + sec('<pctVal>not-a-number</pctVal>'),
    )
    expect(report.holdings[0].name).toBe('Repo Agreement')
    expect(report.holdings[1].name).toBe('Unknown')
    expect(report.holdings[1].pctVal).toBeNull()
    expect(report.holdings[1].balance).toBeNull()
  })

  it('does not throw on malformed or truncated XML', () => {
    expect(() => parseNportReport('')).not.toThrow()
    expect(() => parseNportReport('<<<not xml >>>')).not.toThrow()
    // A truncated tag never matches (the regex needs the closing tag), so the
    // row degrades to Unknown rather than throwing.
    const truncated = parseNportReport('<invstOrSec><name>Cut off')
    expect(truncated.asOf).toBeNull()
    expect(truncated.holdings).toHaveLength(1)
    expect(truncated.holdings[0].name).toBe('Unknown')
    expect(parseNportReport('no securities here').holdings).toEqual([])
  })
})

// Item B.3.a exactly as two real filings carry it, fetched 2026-10-17: iShares
// IEF (accession 0002071691-26-016715, positive figures) and Vanguard BND
// (0000794105-26-000276, negative figures). Copied, not composed, so the test
// holds the parser to what the SEC serves rather than to what the code expects.
const IEF_CUR_METRICS = `
      <curMetrics>
        <curMetric>
          <curCd>USD</curCd>
          <intrstRtRiskdv01 period10Yr="15343879.43000000" period1Yr="546253.35000000" period30Yr="0.00000000" period3Mon="44721.79000000" period5Yr="17838412.59000000"/>
          <intrstRtRiskdv100 period10Yr="1533672419.33000000" period1Yr="54517730.96000000" period30Yr="0.00000000" period3Mon="4289652.26000000" period5Yr="1786063591.63000000"/>
        </curMetric>
      </curMetrics>`
const BND_CUR_METRICS = `
      <curMetrics>
        <curMetric>
          <curCd>USD</curCd>
          <intrstRtRiskdv01 period10Yr="-86242242.46706608" period1Yr="-26381609.88995072" period30Yr="-48588765.93585961" period3Mon="-374185.91679064" period5Yr="-64203513.91043710"/>
          <intrstRtRiskdv100 period10Yr="-8413012502.15894500" period1Yr="-2624961116.22410200" period30Yr="-4540781968.69735100" period3Mon="-37531035.75855026" period5Yr="-6376578164.95474000"/>
        </curMetric>
      </curMetrics>`

describe('parseNportRateRisk (Item B.3.a)', () => {
  it('sums all five maturity buckets per currency, keeping the filer’s sign', () => {
    const [ief] = parseNportRateRisk(IEF_CUR_METRICS)
    expect(ief.currency).toBe('USD')
    expect(ief.dv01).toBeCloseTo(15343879.43 + 546253.35 + 0 + 44721.79 + 17838412.59, 2)
    const [bnd] = parseNportRateRisk(BND_CUR_METRICS)
    expect(bnd.dv01).toBeLessThan(0)
    expect(bnd.dv01).toBeCloseTo(-225790318.12, 1)
  })

  it('reads DV01 only, never DV100, whose direction appears to differ by filer', () => {
    // A DV100 element on its own is not enough for an entry.
    const dv100Only = IEF_CUR_METRICS.replace(/<intrstRtRiskdv01[^>]*\/>/, '')
    expect(parseNportRateRisk(dv100Only)).toEqual([])
    expect(Object.keys(parseNportRateRisk(IEF_CUR_METRICS)[0]).sort()).toEqual(['currency', 'dv01'])
  })

  it('reads net assets and rate risk through parseNportReport', () => {
    const report = parseNportReport(`
      <edgarSubmission><formData><genInfo><repPdDate>2026-05-31</repPdDate></genInfo>
      <fundInfo><totAssets>48335873263.67</totAssets><netAssets>48329792760.21</netAssets>
      ${IEF_CUR_METRICS}</fundInfo></formData></edgarSubmission>`)
    expect(report.netAssets).toBeCloseTo(48329792760.21, 2)
    expect(report.rateRisk).toHaveLength(1)
  })

  it('returns one entry per currency', () => {
    const two = IEF_CUR_METRICS.replace('</curMetrics>',
      '<curMetric><curCd>EUR</curCd><intrstRtRiskdv01 period3Mon="1" period1Yr="1" period5Yr="1" period10Yr="1" period30Yr="1"/>'
      + '</curMetric></curMetrics>')
    expect(parseNportRateRisk(two).map((r) => [r.currency, r.dv01])).toEqual([['USD', expect.any(Number)], ['EUR', 5]])
  })

  it('drops a currency with a missing or unreadable bucket rather than total four of five', () => {
    const missing = IEF_CUR_METRICS.replace(' period30Yr="0.00000000"', '')
    expect(parseNportRateRisk(missing)).toEqual([])
    const garbled = IEF_CUR_METRICS.replace('period5Yr="17838412.59000000"', 'period5Yr="N/A"')
    expect(parseNportRateRisk(garbled)).toEqual([])
  })

  it('is empty for a filing without the section (stock funds), and never throws', () => {
    expect(parseNportRateRisk(`<fundInfo><netAssets>1</netAssets></fundInfo>`)).toEqual([])
    expect(parseNportReport(APPLE).rateRisk).toEqual([])
    expect(parseNportReport(APPLE).netAssets).toBeNull()
    expect(() => parseNportRateRisk('<curMetrics><curMetric><intrstRtRiskdv01')).not.toThrow()
  })
})

// T-455: four holdings exactly as two real filings carry them. They were read from copies of the
// filings already saved on the build machine (the app's own fetch cache), not fetched for this
// test: a cloud session sends nothing to the SEC, whose requests carry the owner's email. Copied,
// not composed, so the parser is held to what the SEC serves.
// Growth Fund of America, accession 0001193125-26-439060 (report date 2026-08-31).
const LOREAL_EUR = `<invstOrSec>
        <name>L'OREAL SA</name>
        <lei>529900JI1GG6F7RKVI53</lei>
        <title>L'OREAL SA (LOYALTY BONUS DIV) (NOT LISTED OR TRADING)</title>
        <cusip>N/A</cusip>
        <identifiers>
          <isin value="FR0011149590"/>
          <other otherDesc="CGSymbol" value="ECL159349"/>
        </identifiers>
        <balance>230933.00</balance>
        <units>NS</units>
        <currencyConditional curCd="EUR" exchangeRt="0.860919"/>
        <valUSD>103192015.02</valUSD>
        <pctVal>0.0292157301</pctVal>
        <payoffProfile>Long</payoffProfile>
        <assetCat>EC</assetCat>
        <issuerCat>CORP</issuerCat>
        <invCountry>FR</invCountry>

        <isRestrictedSec>N</isRestrictedSec>

        <fairValLevel>2</fairValLevel>
        <securityLending>
          <isCashCollateral>N</isCashCollateral>
          <isNonCashCollateral>N</isNonCashCollateral>
          <isLoanByFund>N</isLoanByFund>
        </securityLending>
      </invstOrSec>`

// Growth Fund of America, accession 0001193125-26-439060.
const UBER_CONVERTIBLE = `<invstOrSec>
        <name>UBER TECHNOLOGIES INC</name>
        <lei>549300B2FTG34FILDR98</lei>
        <title>UBER TECHNOLOGIES INC CV 0.0% 05-15-28</title>
        <cusip>90353TAS9</cusip>
        <identifiers>
          <isin value="US90353TAS96"/>
          <other otherDesc="CG Symbol" value="FBU9825"/>
        </identifiers>
        <balance>68570000.00</balance>
        <units>PA</units>
        <curCd>USD</curCd>
        <valUSD>73095620.00</valUSD>
        <pctVal>0.0206948368</pctVal>
        <payoffProfile>Long</payoffProfile>
        <assetCat>DBT</assetCat>
        <issuerCat>CORP</issuerCat>
        <invCountry>US</invCountry>

        <isRestrictedSec>N</isRestrictedSec>

        <fairValLevel>2</fairValLevel>
        <debtSec>
          <maturityDt>2028-05-15</maturityDt>
          <couponKind>Fixed</couponKind>
          <annualizedRt>0.000000000000</annualizedRt>
          <isDefault>N</isDefault>
          <areIntrstPmntsInArrs>N</areIntrstPmntsInArrs>
          <isPaidKind>N</isPaidKind>
          <isMandatoryConvrtbl>N</isMandatoryConvrtbl>
          <isContngtConvrtbl>N</isContngtConvrtbl>
          <dbtSecRefInstruments>
            <dbtSecRefInstrument>
              <name>AURORA INNOVATION INC</name>
              <title>AURORA INNOVATION INC CL A</title>
              <curCd>USD</curCd>
              <identifiers>
                <cusip value="051774107"/>
                <isin value="US0517741072"/>
                <ticker value="AUR"/>
                <other otherDesc="CGSymbol" value="AUR"/>
              </identifiers>
            </dbtSecRefInstrument>
          </dbtSecRefInstruments>
          <currencyInfos>
            <currencyInfo convRatio="0.117647100000" curCd="USD"/>
          </currencyInfos>
          <delta>XXXX</delta>
        </debtSec>
        <securityLending>
          <isCashCollateral>N</isCashCollateral>
          <isNonCashCollateral>N</isNonCashCollateral>
          <isLoanByFund>N</isLoanByFund>
        </securityLending>
      </invstOrSec>`

// Growth Fund of America, accession 0001193125-26-439060.
const CENTRAL_CASH_FUND = `<invstOrSec>
        <name>CAPITAL GROUP CENTRAL CASH FUND</name>
        <lei>549300YD0SRETB6WWP29</lei>
        <title>CAPITAL GROUP CENTRAL CASH FUND</title>
        <cusip>14020B102</cusip>
        <identifiers>
          <isin value="US14020B1026"/>
          <ticker value="CMQXX"/>
          <other otherDesc="CG Symbol" value="MFC705"/>
        </identifiers>
        <balance>75724861.36</balance>
        <units>NS</units>
        <curCd>USD</curCd>
        <valUSD>7571728887.39</valUSD>
        <pctVal>2.1437083818</pctVal>
        <payoffProfile>Long</payoffProfile>
        <assetCat>STIV</assetCat>
        <issuerCat>RF</issuerCat>
        <invCountry>US</invCountry>

        <isRestrictedSec>N</isRestrictedSec>

        <fairValLevel>1</fairValLevel>
        <securityLending>
          <isCashCollateral>N</isCashCollateral>
          <isNonCashCollateral>N</isNonCashCollateral>
          <isLoanByFund>N</isLoanByFund>
        </securityLending>
      </invstOrSec>`

// Vanguard 500 Index Fund, accession 0000036405-26-000473 (report date 2026-06-30).
const VISA_SWAP = `<invstOrSec>
        <name>N/A</name>
        <lei>N/A</lei>
        <title>TRS:VISA INC-CLASS A SHARES USD 2026-Aug-31</title>
        <cusip>N/A</cusip>
        <identifiers>
          <other otherDesc="CONTRACT_VANGUARD_ID" value="V1048202001"/>
        </identifiers>
        <balance>850000.00000000</balance>
        <units>NC</units>
        <curCd>USD</curCd>
        <valUSD>10684500.00000000</valUSD>
        <pctVal>0.000639318945</pctVal>
        <payoffProfile>N/A</payoffProfile>
        <assetCat>DE</assetCat>
        <issuerConditional desc="N/A" issuerCat="OTHER"/>
        <invCountry>N/A</invCountry>

        <isRestrictedSec>N</isRestrictedSec>

        <fairValLevel>2</fairValLevel>
        <derivativeInfo>
          <swapDeriv derivCat="SWP">
            <counterparties>
              <counterpartyName>BANK OF AMERICA, N.A.</counterpartyName>
              <counterpartyLei>B4TYDEB6GKMZO031MB27</counterpartyLei>
            </counterparties>
            <descRefInstrmnt>
              <otherRefInst>
                <issuerName>N/A</issuerName>
                <issueTitle>VISA INC-CLASS A</issueTitle>
                <identifiers>
                  <cusip value="92826C839"/>
                </identifiers>
              </otherRefInst>
            </descRefInstrmnt>
            <swapFlag>Y</swapFlag>
            <otherRecDesc fixedOrFloating="Other">Receive positive return on reference instrument</otherRecDesc>
            <floatingPmntDesc curCd="USD" fixedOrFloating="Floating" floatingRtIndex="OBFR01" floatingRtSpread="0.00000000" pmntAmt="0.00000000">
              <rtResetTenors>
                <rtResetTenor rateTenor="Day" rateTenorUnit="62" resetDt="Month" resetDtUnit="1"/>
              </rtResetTenors>
            </floatingPmntDesc>
            <terminationDt>2026-08-31</terminationDt>
            <upfrontPmnt>0.00000000</upfrontPmnt>
            <pmntCurCd>USD</pmntCurCd>
            <upfrontRcpt>0.00000000</upfrontRcpt>
            <rcptCurCd>USD</rcptCurCd>
            <notionalAmt>280942000.00000000</notionalAmt>
            <curCd>USD</curCd>
            <unrealizedAppr>10684500.00000000</unrealizedAppr>
          </swapDeriv>
        </derivativeInfo>
        <securityLending>
          <isCashCollateral>N</isCashCollateral>
          <isNonCashCollateral>N</isNonCashCollateral>
          <isLoanByFund>N</isLoanByFund>
        </securityLending>
      </invstOrSec>`


describe('parseNportReport: where a holding is (T-455)', () => {
  const one = (xml: string) => parseNportReport(xml).holdings[0]

  it('reads the issuer country, currency and issuer kind of an ordinary holding', () => {
    expect(one(CENTRAL_CASH_FUND)).toMatchObject({ country: 'US', currency: 'USD', issuerCat: 'RF', maturity: null })
  })

  it('reads a holding outside US dollars from its currencyConditional element', () => {
    // L'Oréal has no <curCd>: its currency and exchange rate are attributes of <currencyConditional>.
    expect(LOREAL_EUR).not.toContain('<curCd>')
    expect(one(LOREAL_EUR)).toMatchObject({ country: 'FR', currency: 'EUR', issuerCat: 'CORP' })
  })

  it('reads a bond’s maturity, and its own currency rather than its reference stock’s', () => {
    const uber = one(UBER_CONVERTIBLE)
    expect(uber).toMatchObject({ country: 'US', currency: 'USD', issuerCat: 'CORP', maturity: '2028-05-15', assetCat: 'DBT' })
    // The convertible's <debtSec> names Aurora's stock with a <curCd> of its own. Were the bond
    // in euros, written as L'Oréal's is, the first <curCd> in the block would be Aurora's.
    const inEuros = UBER_CONVERTIBLE.replace('<curCd>USD</curCd>\n        <valUSD>', '<currencyConditional curCd="EUR" exchangeRt="0.860919"/>\n        <valUSD>')
    expect(inEuros).not.toBe(UBER_CONVERTIBLE)
    expect(inEuros).toContain('<curCd>USD</curCd>')
    expect(one(inEuros).currency).toBe('EUR')
  })

  it('leaves a swap’s "N/A" country blank, and reads its issuer kind from issuerConditional', () => {
    expect(VISA_SWAP).toContain('<invCountry>N/A</invCountry>')
    expect(one(VISA_SWAP)).toMatchObject({ country: null, currency: 'USD', issuerCat: 'OTHER', maturity: null, assetCat: 'DE' })
  })

  it('does not read a country, currency or issuer kind from a nested section', () => {
    // Moving the swap's own fields away leaves only the ones nested in <derivativeInfo>.
    const bare = VISA_SWAP.replace('<curCd>USD</curCd>', '').replace(/<issuerConditional[^>]*\/>/, '')
    expect(bare).toContain('curCd="USD"')
    expect(one(bare)).toMatchObject({ currency: null, issuerCat: null })
  })

  it('rejects values that are not codes, and a maturity that is not a date', () => {
    const odd = sec('<name>Odd</name><pctVal>1</pctVal><curCd>US Dollar</curCd><issuerCat>corp</issuerCat><invCountry>usa</invCountry>'
      + '<isRestrictedSec>N</isRestrictedSec><debtSec><maturityDt>N/A</maturityDt></debtSec>')
    expect(one(odd)).toMatchObject({ country: null, currency: null, issuerCat: 'CORP', maturity: null })
  })
})

const entry = (accession: string, date: string, cik: string) => `
  <entry>
    <accession-number>${accession}</accession-number>
    <filing-date>${date}</filing-date>
    <link href="https://www.sec.gov/Archives/edgar/data/${cik}/000123456789/index.htm"/>
  </entry>`

describe('parseNportFilingsAtom', () => {
  it('extracts accession, filed date, and the trust CIK from the archive link', () => {
    const filings = parseNportFilingsAtom(`<feed>${entry('0001234567-26-000001', '2026-05-28', '884394')}</feed>`)
    expect(filings).toEqual([
      { accession: '0001234567-26-000001', cik: '884394', filedAt: '2026-05-28' },
    ])
  })

  it('dedupes repeated accessions and applies the limit', () => {
    const xml = `<feed>${entry('0001-26-000001', '2026-05-28', '1')}${entry('0001-26-000001', '2026-05-28', '1')}${entry('0001-26-000002', '2026-02-27', '1')}</feed>`
    expect(parseNportFilingsAtom(xml).map((f) => f.accession))
      .toEqual(['0001-26-000001', '0001-26-000002'])
    expect(parseNportFilingsAtom(xml, 1)).toHaveLength(1)
  })

  it('skips entries missing an accession or archive CIK, and survives garbage', () => {
    expect(parseNportFilingsAtom('<feed><entry><title>no ids</title></entry></feed>')).toEqual([])
    expect(() => parseNportFilingsAtom('')).not.toThrow()
    expect(parseNportFilingsAtom('total garbage')).toEqual([])
  })
})

// T-459: Items B.5.a and B.6, copied from filings already in the build cache (nothing fetched).
// Vanguard 500 Index Fund's filing for the quarter to 2026-06-30 (C000092055 is VOO), and Growth
// Fund of America's to 2026-08-31, whose returns mix 2 and 16 decimals and whose third month has a
// negative reinvestment, as filed.
const VFIAX_Q2 = `<repPdDate>2026-06-30</repPdDate><netAssets>1671231561960.14</netAssets>
<returnInfo>
        <monthlyTotReturns>
          <monthlyTotReturn classId="C000007774" rtn1="10.49014889" rtn2="5.25936275" rtn3="-0.95490903"/>
          <monthlyTotReturn classId="C000170274" rtn1="10.49023291" rtn2="5.26420173" rtn3="-0.95346416"/>
          <monthlyTotReturn classId="C000007773" rtn1="10.48124793" rtn2="5.24963951" rtn3="-0.96247233"/>
          <monthlyTotReturn classId="C000092055" rtn1="10.49057487" rtn2="5.26044899" rtn3="-0.95476134"/>
        </monthlyTotReturns>
        <monthlyReturnCats><commodityContracts><mon1 netRealizedGain="0.00000000" netUnrealizedAppr="0.00000000"/></commodityContracts></monthlyReturnCats>
        <othMon1 netRealizedGain="4214747723.27000000" netUnrealizedAppr="145314910868.08000000"/>
</returnInfo>
<mon1Flow redemption="12174698544.92000000" reinvestment="5915.33000000" sales="40632647042.06010000"/>
<mon2Flow redemption="16225703909.41000000" reinvestment="435.62000000" sales="32054277718.52000000"/>
<mon3Flow redemption="102779354536.56000000" reinvestment="1706081333.02000000" sales="92586020974.68990000"/>`

const GFA_Q3 = `<monthlyTotReturns>
          <monthlyTotReturn classId="C000025064" rtn1="-0.5676239900000000" rtn2="-3.49" rtn3="3.81"/>
          <monthlyTotReturn classId="C000224556" rtn1="-0.5299840000000000" rtn2="-3.47" rtn3="3.83"/>
        </monthlyTotReturns>
<mon1Flow redemption="4149250807.9100" reinvestment="11152.1500" sales="2128117167.2900"/>
<mon2Flow redemption="4725860194.4100" reinvestment="451.2900" sales="2731525918.6200"/>
<mon3Flow redemption="5555532035.0200" reinvestment="-2256.2700" sales="3208069595.1600"/>`

describe('Items B.5.a and B.6: returns and money flows (T-459)', () => {
  it('reads each share class’s three monthly returns', () => {
    const r = parseNportReturns(VFIAX_Q2)
    expect(r).toHaveLength(4)
    expect(r.find((x) => x.classId === 'C000092055')).toEqual({ classId: 'C000092055', months: [10.49057487, 5.26044899, -0.95476134] })
    // Not the gains-by-category <mon1> rows of Item B.5.b, which share the section.
    expect(r.every((x) => x.classId?.startsWith('C0'))).toBe(true)
  })

  it('reads returns written to 2 or 16 decimals alike', () => {
    expect(parseNportReturns(GFA_Q3)[0].months).toEqual([-0.56762399, -3.49, 3.81])
  })

  it('reads each month’s money in and out, a negative figure as filed', () => {
    expect(parseNportFlows(VFIAX_Q2)[2]).toEqual({ sales: 92586020974.6899, reinvestment: 1706081333.02, redemption: 102779354536.56 })
    expect(parseNportFlows(GFA_Q3)[2]?.reinvestment).toBe(-2256.27)
  })

  it('gives null for "N/A", a class with no id, and a filing with neither section', () => {
    const r = parseNportReturns('<monthlyTotReturns><monthlyTotReturn rtn1="N/A" rtn2="1.5" rtn3=""/></monthlyTotReturns>')
    expect(r).toEqual([{ classId: null, months: [null, 1.5, null] }])
    expect(parseNportReturns('<netAssets>5</netAssets>')).toEqual([])
    expect(parseNportFlows('<netAssets>5</netAssets>')).toEqual([null, null, null])
    expect(parseNportFlows('<mon2Flow sales="N/A" reinvestment="0" redemption="7"/>')).toEqual([null, { sales: null, reinvestment: 0, redemption: 7 }, null])
  })

  it('comes through parseNportReport', () => {
    const report = parseNportReport(VFIAX_Q2)
    expect(report.asOf).toBe('2026-06-30')
    expect(report.returns).toHaveLength(4)
    expect(report.flows[0]?.sales).toBe(40632647042.0601)
  })
})

describe('fetchNewestNportReport: the newest PERIOD, not the newest filing (T-487)', () => {
  // IBDV, measured 2026-12-23: the newest FILING amended the 2023-04-30 period,
  // so filings[0] served a three-year-old portfolio. The helper must keep the
  // report whose as-of date is newest, and stop probing once one is current.
  const atom = (...rows: Array<[string, string]>) =>
    `<feed>${rows.map(([acc, date]) => entry(acc, date, '884394')).join('')}</feed>`
  const doc = (asOf: string) => `<formData><genInfo><repPdDate>${asOf}</repPdDate></genInfo></formData>`

  const NOW = new Date('2026-12-23T00:00:00Z')
  let calls: string[]

  const mockFetch = (answers: Record<string, { body: string; status?: number }>) => {
    calls = []
    vi.stubGlobal('fetch', vi.fn(async (url: string | URL) => {
      const u = String(url)
      calls.push(u)
      const hit = Object.entries(answers).find(([key]) => u.includes(key))
      if (!hit) throw new Error(`unmocked fetch: ${u}`)
      const { body, status = 200 } = hit[1]
      return new Response(body, { status })
    }))
  }

  afterEach(() => vi.unstubAllGlobals())

  it('skips a recent amendment of an old period and keeps the newest as-of date', async () => {
    const { fetchNewestNportReport } = await import('../nport')
    mockFetch({
      'browse-edgar': { body: atom(['0001111111-26-000009', '2026-12-20'], ['0002222222-26-000005', '2026-09-25']) },
      '000111111126000009': { body: doc('2023-04-30') }, // the amendment
      '000222222226000005': { body: doc('2026-07-31') }, // the real current period
    })
    const got = await fetchNewestNportReport('S000068777', { now: NOW })
    expect(got?.report.asOf).toBe('2026-07-31')
    expect(got?.ref.accession).toBe('0002222222-26-000005')
  })

  it('stops after one report when its period is already current', async () => {
    const { fetchNewestNportReport } = await import('../nport')
    mockFetch({
      'browse-edgar': { body: atom(['0001111111-26-000009', '2026-12-20'], ['0002222222-26-000005', '2026-09-25']) },
      '000111111126000009': { body: doc('2026-07-31') },
    })
    const got = await fetchNewestNportReport('S000068777', { now: NOW })
    expect(got?.report.asOf).toBe('2026-07-31')
    // One browse + exactly one primary document: a fresh first report probes no further.
    expect(calls.filter((u) => u.includes('primary_doc'))).toHaveLength(1)
  })

  it('keeps a stale first report when a later probe fails, and answers null with no filings', async () => {
    const { fetchNewestNportReport } = await import('../nport')
    mockFetch({
      'browse-edgar': { body: atom(['0001111111-26-000009', '2026-12-20'], ['0002222222-26-000005', '2026-09-25']) },
      '000111111126000009': { body: doc('2023-04-30') },
      '000222222226000005': { body: 'gone', status: 500 },
    })
    const got = await fetchNewestNportReport('S000068777', { now: NOW })
    expect(got?.report.asOf).toBe('2023-04-30')

    mockFetch({ 'browse-edgar': { body: '<feed></feed>' } })
    expect(await fetchNewestNportReport('S000068777', { now: NOW })).toBeNull()
  })
})
