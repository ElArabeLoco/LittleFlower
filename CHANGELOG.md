# Changelog

All notable changes to Florecita will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Releases from v0.1.0 onward are automated via
[release-please](https://github.com/googleapis/release-please) using
[Conventional Commits](https://www.conventionalcommits.org/).

---

## [0.22.1](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.22.0...littleflower-v0.22.1) (2026-12-16)


### Bug Fixes

* **nav:** reopen Gastos in the view used last, month or year ([#102](https://github.com/ElArabeLoco/LittleFlower/issues/102)) ([2c750a2](https://github.com/ElArabeLoco/LittleFlower/commit/2c750a2880d6add21ce7ef66985c50074b3c5264))

## [0.22.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.21.0...littleflower-v0.22.0) (2026-12-16)


### Features

* **budgets:** choose which partidas carry over, one by one or all at once ([#97](https://github.com/ElArabeLoco/LittleFlower/issues/97)) ([855d3f2](https://github.com/ElArabeLoco/LittleFlower/commit/855d3f2d69f87ede7e0544b01353883d5ee25722))
* **budgets:** show unpaid earlier months in Mes, Inicio, Año and Gráficas ([#95](https://github.com/ElArabeLoco/LittleFlower/issues/95)) ([afee036](https://github.com/ElArabeLoco/LittleFlower/commit/afee036d3df437e8c814fd89a3cc08c7049fe2a6))
* **debts:** move settled debts to their own collapsed section ([#98](https://github.com/ElArabeLoco/LittleFlower/issues/98)) ([856278a](https://github.com/ElArabeLoco/LittleFlower/commit/856278a9028c47444dbf44757cfad1c2c9dbb1f8))
* **expenses:** ask whether a payment settles an overdue month or is made now ([#96](https://github.com/ElArabeLoco/LittleFlower/issues/96)) ([c3afd2c](https://github.com/ElArabeLoco/LittleFlower/commit/c3afd2c13d3f5b22562fc190bde9f29ef9011fd8))

## [0.21.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.20.0...littleflower-v0.21.0) (2026-12-16)


### Features

* **budgets:** compute what an unpaid partida carries to the next month ([#94](https://github.com/ElArabeLoco/LittleFlower/issues/94)) ([e7dce27](https://github.com/ElArabeLoco/LittleFlower/commit/e7dce2767bee8bb27d37ea9b3ce67d1bead9bb57))
* **income:** use a month's TRM for the rest of its year ([#93](https://github.com/ElArabeLoco/LittleFlower/issues/93)) ([67f5f36](https://github.com/ElArabeLoco/LittleFlower/commit/67f5f3637026b5d1b40a1632d6cd1e4f8858073c))


### Bug Fixes

* **dates:** use the device's local month and day instead of UTC ([e7dce27](https://github.com/ElArabeLoco/LittleFlower/commit/e7dce2767bee8bb27d37ea9b3ce67d1bead9bb57))

## [0.20.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.19.0...littleflower-v0.20.0) (2026-10-26)


### Features

* **budgets:** expense history per partida with icon-only actions ([#90](https://github.com/ElArabeLoco/LittleFlower/issues/90)) ([87c9ec4](https://github.com/ElArabeLoco/LittleFlower/commit/87c9ec4069837d91d7f831e95f1e8dcd16025da9))

## [0.19.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.18.1...littleflower-v0.19.0) (2026-10-26)


### Features

* **budgets:** block deleting or narrowing a partida past its expenses ([d43fbb8](https://github.com/ElArabeLoco/LittleFlower/commit/d43fbb8c00c310fe56b49e5b16df98b8e16346fa))
* **budgets:** finish action and collapsed finished section on Partidas ([015c4fd](https://github.com/ElArabeLoco/LittleFlower/commit/015c4fdf71695c4f145820582b9e8e7397d81a80))


### Bug Fixes

* **budgets:** keep English month names capitalized in the finish dialog ([43fd0b1](https://github.com/ElArabeLoco/LittleFlower/commit/43fd0b10bd342699a99e7790a1967de7f91328d0))
* **year-view:** hide budgets that are not active in the viewed year ([890609f](https://github.com/ElArabeLoco/LittleFlower/commit/890609fe273c1cf9016e67a864c1b1cca9ef2000))

## [0.18.1](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.18.0...littleflower-v0.18.1) (2026-10-26)


### Bug Fixes

* **brand:** app icon with a flower sprouting from gold coins ([#85](https://github.com/ElArabeLoco/LittleFlower/issues/85)) ([d499ea2](https://github.com/ElArabeLoco/LittleFlower/commit/d499ea2c329b30cb7893bb9f1738f050ae2a2eac))
* **nav:** rename and regroup sections around a Gastos tab ([#86](https://github.com/ElArabeLoco/LittleFlower/issues/86)) ([c846023](https://github.com/ElArabeLoco/LittleFlower/commit/c846023eabf7c3895c3f5289fbc0247d40b77b26))

## [0.18.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.17.1...littleflower-v0.18.0) (2026-10-25)


### Features

* **dashboard:** per-user configurable dashboard with a tactile edit mode ([#83](https://github.com/ElArabeLoco/LittleFlower/issues/83)) ([2f75790](https://github.com/ElArabeLoco/LittleFlower/commit/2f75790e22570217d0f5952d7dd7861f5f8d574b))

## [0.17.1](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.17.0...littleflower-v0.17.1) (2026-10-24)


### Bug Fixes

* **brand:** light app icon with a gold coin heart ([#81](https://github.com/ElArabeLoco/LittleFlower/issues/81)) ([1115499](https://github.com/ElArabeLoco/LittleFlower/commit/11154999f2d39a14f050d6d14d750910b5b0810a))

## [0.17.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.16.0...littleflower-v0.17.0) (2026-10-24)


### Features

* **assets:** assets with holders and a net worth view, unified and per member ([#78](https://github.com/ElArabeLoco/LittleFlower/issues/78)) ([9d5b45c](https://github.com/ElArabeLoco/LittleFlower/commit/9d5b45c1754ccfc5b65ac9f20f4c30c0f5d664dd))


### Bug Fixes

* **assets:** update asset values by hand, with history and a value changes report ([#80](https://github.com/ElArabeLoco/LittleFlower/issues/80)) ([82e971e](https://github.com/ElArabeLoco/LittleFlower/commit/82e971e40897b411612f3adcc3c670c83e18583a))

## [0.16.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.15.0...littleflower-v0.16.0) (2026-10-24)


### Features

* **members:** household members and shared holders for incomes and debts ([#76](https://github.com/ElArabeLoco/LittleFlower/issues/76)) ([3072d8d](https://github.com/ElArabeLoco/LittleFlower/commit/3072d8d264c02440c73de087f8e68ad9818b1dda))

## [0.15.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.14.0...littleflower-v0.15.0) (2026-10-23)


### Features

* **debts:** financial debts with interest, amortization and payment projection ([#74](https://github.com/ElArabeLoco/LittleFlower/issues/74)) ([f878833](https://github.com/ElArabeLoco/LittleFlower/commit/f878833e1790fd54d2d29429225d628adaf0242e))

## [0.14.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.13.0...littleflower-v0.14.0) (2026-10-23)


### Features

* Florecita brand rollout, new landing, Home and dashboard metric explanations ([#73](https://github.com/ElArabeLoco/LittleFlower/issues/73)) ([4063227](https://github.com/ElArabeLoco/LittleFlower/commit/4063227d81cf8b6fff2056d6be4c2c816f1cabfb))
* **year-view:** spreadsheet-style annual sheet with lenses, selection and status bar ([#71](https://github.com/ElArabeLoco/LittleFlower/issues/71)) ([39614d3](https://github.com/ElArabeLoco/LittleFlower/commit/39614d33c8584cf95b22f43b58f2258dc01d3720))

## [0.13.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.12.3...littleflower-v0.13.0) (2026-10-17)


### Features

* UI revamp, sync console and large-title headers ([#69](https://github.com/ElArabeLoco/LittleFlower/issues/69)) ([69c30af](https://github.com/ElArabeLoco/LittleFlower/commit/69c30afff8aa47a50e96f4855bb059a1abccf5cd))

## [0.12.3](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.12.2...littleflower-v0.12.3) (2026-07-01)


### Bug Fixes

* **appshell:** split dual budget group totals by payment mode ([#66](https://github.com/ElArabeLoco/LittleFlower/issues/66)) ([e44bc98](https://github.com/ElArabeLoco/LittleFlower/commit/e44bc98383b4849851e70dfcd765c20553eccbb1))

## [0.12.2](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.12.1...littleflower-v0.12.2) (2026-06-30)


### Bug Fixes

* **yearview:** exclude ended incomes from available row ([#64](https://github.com/ElArabeLoco/LittleFlower/issues/64)) ([84d7001](https://github.com/ElArabeLoco/LittleFlower/commit/84d700177839c9d169374c0c3301032c36ed5960))

## [0.12.1](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.12.0...littleflower-v0.12.1) (2026-06-06)


### Bug Fixes

* **repos:** replace unreliable rowsAffected with SELECT EXISTS in upsert functions ([#62](https://github.com/ElArabeLoco/LittleFlower/issues/62)) ([2473374](https://github.com/ElArabeLoco/LittleFlower/commit/24733749e9ca5093e2ef9c3da40ff46f91f5c93f))

## [0.12.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.11.1...littleflower-v0.12.0) (2026-05-21)


### Features

* **dashboard:** compact YearView header, expense history charts, remove exceeded budgets, icon alignment fix ([#60](https://github.com/ElArabeLoco/LittleFlower/issues/60)) ([24a5a1f](https://github.com/ElArabeLoco/LittleFlower/commit/24a5a1f3b602f461de8f7ea3c7f93c3ff216ae4b))

## [0.11.1](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.11.0...littleflower-v0.11.1) (2026-04-27)


### Bug Fixes

* **build:** export missing types from components/yearViewTypes and fix budgets prop type ([#58](https://github.com/ElArabeLoco/LittleFlower/issues/58)) ([3a03c7e](https://github.com/ElArabeLoco/LittleFlower/commit/3a03c7e2e34b373970dcf7fb3be0825f961e4255))

## [0.11.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.10.0...littleflower-v0.11.0) (2026-04-27)


### Features

* **year-view:** make CC and Cash sections collapsible ([#53](https://github.com/ElArabeLoco/LittleFlower/issues/53)) ([c9f602a](https://github.com/ElArabeLoco/LittleFlower/commit/c9f602a3f5614eddaecf34ba2fe8df6ca34a60d1))


### Bug Fixes

* **build:** resolve TS6133 and TS2300 errors blocking Vercel deploy ([#56](https://github.com/ElArabeLoco/LittleFlower/issues/56)) ([3cec729](https://github.com/ElArabeLoco/LittleFlower/commit/3cec72980d5069d322759b41438aa8583741992c))

## [0.10.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.9.0...littleflower-v0.10.0) (2026-04-24)


### Features

* **finances:** add Transactions page with CC and cash grids ([#51](https://github.com/ElArabeLoco/LittleFlower/issues/51)) ([acfe599](https://github.com/ElArabeLoco/LittleFlower/commit/acfe599d3613b0c4ed736c6d862dd38fc36583c7))

## [0.9.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.8.0...littleflower-v0.9.0) (2026-04-24)


### Features

* **budget:** rename Balance Real → Balance Ideal + add true Balance Real ([d1e0087](https://github.com/ElArabeLoco/LittleFlower/commit/d1e0087a4db6dece0433031a16427073b231e4ef))
* **budget:** rename Balance Real → Balance Ideal; add true Balance Real ([228f772](https://github.com/ElArabeLoco/LittleFlower/commit/228f772f70a835e2654bbb2976ab4d7e9c2e2a7d))


### Bug Fixes

* **budget:** Balance real uses cash-only expenses, not all transactions ([387155a](https://github.com/ElArabeLoco/LittleFlower/commit/387155ac902b492eeeee46a0aba19d0b885ee28f))

## [0.8.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.7.0...littleflower-v0.8.0) (2026-04-24)


### Features

* **dashboard:** add cash burn-up chart alongside credit card burn-up ([#47](https://github.com/ElArabeLoco/LittleFlower/issues/47)) ([bd0db20](https://github.com/ElArabeLoco/LittleFlower/commit/bd0db204deef8c1731871e1da62ad8e505997ef2))

## [0.7.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.6.0...littleflower-v0.7.0) (2026-04-24)


### Features

* add dual payment mode for budgets ([#45](https://github.com/ElArabeLoco/LittleFlower/issues/45)) ([d581fbf](https://github.com/ElArabeLoco/LittleFlower/commit/d581fbf3f331b84076f8f92c8f56e1ebd9f6d5b3))


### Bug Fixes

* add paid_with_credit_card to RegisterFullPaymentPayload and ExpenseRepository mapper ([1cd503f](https://github.com/ElArabeLoco/LittleFlower/commit/1cd503f8bce123b31536cd8a9d65c7715777f292))

## [0.6.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.5.0...littleflower-v0.6.0) (2026-04-14)


### Features

* **dashboard:** add 'Por pagar este mes' pending payments chart ([#44](https://github.com/ElArabeLoco/LittleFlower/issues/44)) ([a997b99](https://github.com/ElArabeLoco/LittleFlower/commit/a997b993f005d783df1a8e2a78eb86e82a686fef))


### Bug Fixes

* **mobile:** collapsible year-view column + dialog bottom sheet ([#43](https://github.com/ElArabeLoco/LittleFlower/issues/43)) ([103d0a0](https://github.com/ElArabeLoco/LittleFlower/commit/103d0a0dcf24450150ecfd639ff082f9be3228c7))
* resolve TS errors in export/import service ([#41](https://github.com/ElArabeLoco/LittleFlower/issues/41)) ([58c05a7](https://github.com/ElArabeLoco/LittleFlower/commit/58c05a7e9232fbf3b6d313c1c17e6b76773e41fb))

## [0.5.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.4.0...littleflower-v0.5.0) (2026-04-10)


### Features

* add data export/import to Settings ([76599b4](https://github.com/ElArabeLoco/LittleFlower/commit/76599b4a81e1ebb1eb6f8cbce3643178bc2e02e6))
* improve horizontal space utilization on wide screens ([#39](https://github.com/ElArabeLoco/LittleFlower/issues/39)) ([6393235](https://github.com/ElArabeLoco/LittleFlower/commit/63932352ad514cfebe58641893eaec7144a62f6a))

## [0.4.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.3.0...littleflower-v0.4.0) (2026-04-10)


### Features

* add interactive income history chart to dashboard ([#37](https://github.com/ElArabeLoco/LittleFlower/issues/37)) ([550c8d7](https://github.com/ElArabeLoco/LittleFlower/commit/550c8d7687bc8db844cc6df068fef7430d6f7db9))

## [0.3.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.2.0...littleflower-v0.3.0) (2026-04-10)


### Features

* make dashboard month-navigable with prev/next navigation ([#34](https://github.com/ElArabeLoco/LittleFlower/issues/34)) ([4998ad6](https://github.com/ElArabeLoco/LittleFlower/commit/4998ad6a6ee75352ea5146864780700ed5489395))
* rich cell interactions on YearView spreadsheet ([#36](https://github.com/ElArabeLoco/LittleFlower/issues/36)) ([dd48a06](https://github.com/ElArabeLoco/LittleFlower/commit/dd48a06cf5793d1ba443994da1c5ea3ad0788654))

## [0.2.0](https://github.com/ElArabeLoco/LittleFlower/compare/littleflower-v0.1.0...littleflower-v0.2.0) (2026-04-08)


### Features

* add SemVer versioning, release-please CI, and CHANGELOG ([#30](https://github.com/ElArabeLoco/LittleFlower/issues/30)) ([6420a38](https://github.com/ElArabeLoco/LittleFlower/commit/6420a385b90ff1f78569ca5497de9ebc38099f72))
* add sort & filter to month and year views ([5876051](https://github.com/ElArabeLoco/LittleFlower/commit/5876051eed83579499df46f5e2f4caf8a07bee4a))


### Bug Fixes

* remove unused SortKey and YearSortKey type imports in test files ([c03d549](https://github.com/ElArabeLoco/LittleFlower/commit/c03d549ae129805ede4be390a733d3eb40b9c956))
* remove unused TS type imports in test files (TS6133) ([e94276a](https://github.com/ElArabeLoco/LittleFlower/commit/e94276a84071c2e09a01b12283fb34f4deae1d07))

## [Unreleased]

## [0.1.0] — 2026-03-23

Initial public release of Florecita — an offline-first household budget tracker
built for couples.

### Added

#### Core product
- Offline-first architecture: PowerSync (SQLite WASM) + Supabase (Postgres + Auth)
- Real-time sync across devices via PowerSync WebSocket; LWW conflict resolution
- Two-person household model — 6-digit join code for onboarding a second member
- PWA support — installable on desktop and mobile, works fully offline
- Dark / light / auto theme, ES/EN language toggle, abbreviated/full number format

#### Budget
- Monthly budget management with configurable categories (credit card vs cash)
- Year view — spreadsheet-style overview of all 12 months with sticky headers
- Month view — budget cards per category with real-time execution tracking

#### Expenses
- Append-only expense ledger (reversals instead of deletes to preserve history)
- Expense form with category, amount, note, and timestamp

#### Income
- Multi-currency income tracking (COP and USD)
- Per-month TRM (exchange rate) entry with auto-carry-forward from last known rate
- Income month overrides — real amount can differ from the default contract amount

#### Debts
- Debt management with debit/credit transaction history
- Balance calculation via domain service (`computeDebtBalance`)

#### Dashboard
- KPI strip: balance, available income, budgeted, spent, pending
- 6-month trend charts (bar + area)
- Category and payment-method pie charts
- Budget burn-up charts (Domicilios, Mercado, Cosas de Salud, credit cards)
- Daily spend distribution charts (restaurants, groceries)
- Top budgets and exceeded budgets charts
- Debt progress and debt evolution charts
- Recent expenses feed

#### Infrastructure & quality
- DDD architecture: domain / application / infrastructure / features / shared
- All mutations go through `mutationWrappers.ts` (auto-populates audit fields)
- Reactive query layer: all SQL in `infrastructure/powersync/queries/`
- `DashboardDataProvider` context — single query set shared across all chart components
- Unit test suite: 168 tests (domain, application hooks, repositories, shared utils)
- Playwright E2E test suite covering all authenticated user flows
- Sentry error tracking integration
- CI: GitHub Actions for E2E tests (public + authenticated jobs)

---

[Unreleased]: https://github.com/ElArabeLoco/LittleFlower/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/ElArabeLoco/LittleFlower/releases/tag/v0.1.0
