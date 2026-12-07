import type { SectorId } from './equityCatalog'

// ─── SEC industry code (SIC) → the app's sector groups ───────────────────────
//
// The Stock Registry's full list (T-450) shows every NYSE and Nasdaq common
// stock, and its sector comes from the industry code (SIC) on the company's own
// SEC registrant record — read offline by `npm run sectors:build` into
// stockSectors.generated.json. This file is the hand-kept grouping of those
// codes into the app's eleven sector names (D246, 2026-12-05): the same names
// the curated catalog uses, so one set of chips filters every stock.
//
// A SIC code is the SEC's own filing category, not a market-data vendor's
// sector, and the two disagree in known places the code cannot resolve:
// internet platforms file under 7370/7372 (computer services/software), and
// payment networks under 7389 (business services, not elsewhere classified),
// so by code alone Alphabet reads as technology rather than communication
// services and Visa as technology rather than financials. A curated stock keeps its
// hand-assigned sector (secEntry overlays the catalog), so those named cases
// never reach the page; for every other stock the code's own grouping is
// stated as what it is — the sector filter's tooltip and the methods page say
// the sector comes from the company's SEC industry code.
//
// Measured against the curated 79 on 2026-12-05 (build script prints the same
// check on every run): 72 of 79 hand-assigned sectors agree with the code's
// grouping; the divergences are GOOGL, META (7370), V, MA (7389), TMO (3829),
// SHW (5200, files as a building-materials retailer) — see
// sicSectors.test.ts, which pins both the agreements and the named list.

const inAny = (sic: number, ranges: Array<[number, number]>): boolean =>
  ranges.some(([lo, hi]) => sic >= lo && sic <= hi)

/**
 * The sector group for an SEC industry code; 'other' for a company without one
 * (a BDC or closed-end fund's record often carries none) or a code outside the
 * map (public administration, blanks).
 */
export function sectorForSic(sic: number | null | undefined): SectorId {
  if (sic == null || !Number.isInteger(sic) || sic <= 0) return 'other'
  const any = (...ranges: Array<[number, number]>) => inAny(sic, ranges)

  // Exact codes whose surrounding range would misfile them.
  if (sic === 2911 || sic === 1311 || sic === 1321) return 'energy'            // refining, crude oil, gas liquids
  if (any([1381, 1389])) return 'energy'                                        // oil & gas field services
  if (sic === 5171 || sic === 5172) return 'energy'                             // petroleum wholesale
  if (any([4610, 4619])) return 'energy'                                        // pipelines
  if (any([2833, 2836])) return 'healthcare'                                    // pharmaceuticals & biologicals
  if (sic === 2840 || sic === 2841 || sic === 2842 || sic === 2844) return 'consumer-staples' // soaps, cleaning, cosmetics
  if (sic === 5122) return 'healthcare'                                         // drug distributors
  if (sic === 5411 || sic === 5412 || sic === 5912) return 'consumer-staples'   // grocery, convenience, drug stores
  if (sic === 5331 || sic === 5399) return 'consumer-staples'                   // discount & general merchandise (as GICS filed Walmart, Costco and Target since 2023)
  if (any([6500, 6599]) || sic === 6798) return 'real-estate'                   // real estate + REITs
  if (sic === 6324) return 'healthcare'                                         // hospital & medical service plans (UnitedHealth, Elevance)
  if (any([3711, 3716]) || sic === 3751) return 'consumer-discretionary'        // autos, RVs, motorcycles
  if (any([3570, 3579], [3660, 3699]) || sic === 3812) return 'technology'      // computers, semiconductors, electronics
  if (any([3630, 3639])) return 'consumer-discretionary'                        // household appliances
  if (any([3600, 3659])) return 'industrials'                                   // electrical equipment & apparatus (GE files 3600)
  if (sic === 3821 || sic === 3826) return 'healthcare'                         // laboratory apparatus & analytical instruments
  if (any([3822, 3829])) return 'technology'                                    // measurement & control instruments
  if (any([3841, 3851])) return 'healthcare'                                    // medical devices, dental, ophthalmic
  if (sic === 4700 || any([4720, 4729])) return 'consumer-discretionary'        // travel arrangement (Booking)
  if (any([7370, 7379]) || sic === 7389) return 'technology'                    // software & computer services; 7389 (business services NEC) is where payment networks and IT-service companies file
  if (any([2711, 2799])) return 'communication-services'                        // publishing & printing
  if (any([4810, 4899])) return 'communication-services'                        // telecom & broadcasting
  if (any([7810, 7849], [7900, 7999])) return 'communication-services'          // movies & entertainment
  if (sic === 7310 || sic === 7311 || sic === 7312) return 'communication-services' // advertising
  if (sic === 7011) return 'consumer-discretionary'                             // hotels
  if (any([5800, 5899])) return 'consumer-discretionary'                        // restaurants
  if (any([7000, 7299], [7500, 7599])) return 'consumer-discretionary'          // lodging, personal & auto services
  if (any([8000, 8099])) return 'healthcare'                                    // health services
  if (sic === 8731) return 'healthcare'                                         // commercial physical & biological research (where biotechs file)

  // Ranges.
  if (any([100, 999])) return 'consumer-staples'                                // agriculture
  if (any([1000, 1299], [1400, 1499])) return 'materials'                       // mining & quarrying, coal
  if (any([1300, 1399])) return 'energy'                                        // oil & gas extraction
  if (any([1500, 1799])) return 'industrials'                                   // construction
  if (any([2000, 2199])) return 'consumer-staples'                              // food, beverages, tobacco
  if (any([2200, 2399], [3100, 3199], [3900, 3999])) return 'consumer-discretionary' // textiles, apparel, leather, misc manufacturing
  if (any([2400, 2699], [2800, 2899], [2900, 2999], [3200, 3399])) return 'materials' // wood, paper, chemicals, petroleum products, glass, metals
  if (any([3000, 3099])) return 'consumer-discretionary'                        // rubber & plastics products
  if (any([3400, 3599], [3700, 3799], [3800, 3899])) return 'industrials'       // fabricated metal, machinery, transport equipment, instruments
  if (any([4000, 4789])) return 'industrials'                                   // transportation
  if (any([4900, 4999])) return 'utilities'
  if (any([5000, 5199])) return 'industrials'                                   // wholesale distributors
  if (any([5200, 5999])) return 'consumer-discretionary'                        // retail
  if (any([6000, 6499], [6700, 6799])) return 'financials'                      // banks, brokers, insurance, holding companies
  if (any([7300, 7399])) return 'industrials'                                   // business services not caught above
  if (any([8100, 8999])) return 'industrials'                                   // legal, engineering, accounting, management
  return 'other'
}

/**
 * The curated stocks whose hand-assigned sector differs from their SIC code's
 * grouping, with the code that causes it — the cases the code cannot resolve.
 * They never reach the page (the catalog's sector wins for curated names);
 * the list exists so the test fails when the set CHANGES, not to fix it.
 */
export const SIC_SECTOR_DIVERGENCES: Record<string, number> = {
  GOOGL: 7370, // internet platforms file as computer services; hand: communication-services
  META: 7370,
  V: 7389,     // payment networks file as data-processing services; hand: financials
  MA: 7389,
  TMO: 3829,   // life-science tools file as measurement instruments; hand: healthcare
  SHW: 5200,   // files as a building-materials retailer; hand: materials
}
