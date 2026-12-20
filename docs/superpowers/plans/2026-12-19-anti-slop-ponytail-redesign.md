# Anti-Slop Frontend Redesign & Ponytail Clean Code Plan

> **For agentic workers:** Apply `anti-slop` (`anti-slop-ui`, `anti-slop-code`, `anti-slop-copywriting`) and `ponytail` (`ponytail`, `ponytail-review`) consistently while preserving all accounting, FIFO, and business invariants.

**Goal:** Redesign every frontend view cleanly around anti-slop UI/copywriting principles while keeping familiar ERP navigation/workflows, eliminate dead code and helper duplication across frontend and backend via Ponytail, pass all backend/frontend build/lint/test gates, and verify live flows in a real browser UI.

**Architecture:**
- **Backend:** Extract shared `normalizeDateRange` utility (`backend/src/common/utils/date-range.util.ts`) to replace 7 duplicate date-range parsing blocks, clear all 8 `oxlint` warnings, and fix stale `app.controller.spec.ts` + add date-range unit tests. Keep all accounting, FIFO, and Pak Pri reconciliation formulas untouched.
- **Frontend Core:** Delete dead Vite template assets (`App.css`, `hero.png`, `react.svg`, `vite.svg`), enforce consistent `tabular-nums` + `focus-visible` defaults in `index.css`, add a shared `QueryErrorAlert` component, and eliminate 20+ duplicated `formatRupiah` / `formatDateIndo` definitions by reusing `lib/export-utils.ts`.
- **Frontend Pages (3 parallel disjoint batches):** Clean up Auth/Shell/Dashboards, Reports/Keuangan, and Inventory/Transaksi/Master-Admin to remove decorative gradients, glow blurs, `Sparkles` icons, emojis, animated fake-live pills, and SaaS marketing clichés while adding real `isError` retry feedback, accessible attributes, and overflow guards.

---

### Task 1: Backend Clean Code & Tests
- Create `backend/src/common/utils/date-range.util.ts` + `date-range.util.spec.ts`.
- Replace 7 duplicate date-range normalization blocks in `inventory.service.ts`, `reports.service.ts`, and `transaksi.service.ts`.
- Remove unused `TransaksiType` in `query-transaksi.dto.ts`, unused `userId` (or prefix `_userId`) in `deleteKonversi`, and unused `err` in `migration.service.ts`.
- Fix `backend/src/app.controller.spec.ts` to verify `getHealth()`.
- Verify: `cd backend && npm run lint && npm run test && npm run build`.

### Task 2: Frontend Shared Core, Assets, Layout & Auth
- Delete unused Vite files (`frontend/src/App.css`, `frontend/src/assets/hero.png`, `frontend/src/assets/react.svg`, `frontend/src/assets/vite.svg`).
- Update `frontend/src/index.css` with accessible `focus-visible` baseline and `.tabular-nums` utility rules (`font-variant-numeric: tabular-nums` on `font-mono` financial elements as clean enhancement).
- Add `frontend/src/components/QueryErrorAlert.tsx` for explicit API query failures with Retry action.
- Clean `AppLayout.tsx`, `LoginPage.tsx`, `ErrorBoundary.tsx`, `Pagination.tsx`, `ExportButtonGroup.tsx`, `Searchable*Select.tsx`, `CurrencyInput.tsx`.

### Task 3: Frontend Redesign — Dashboards, Reports & Keuangan (Disjoint Batch)
- **Dashboards:** `WelcomePage.tsx`, `DashboardPage.tsx`, `IncomeExpenseLineChart.tsx`
- **Reports:** `LabaRugiPage.tsx`, `LabaRugiCurahPage.tsx`, `LaporanAsetPage.tsx`, `NeracaSaldoPage.tsx`, `JurnalUmumPage.tsx`
- **Keuangan:** `BonTitipanPage.tsx`, `PiutangPage.tsx`, `HutangPage.tsx`, `LaporanKasPage.tsx`, `BebanPage.tsx`, `PendapatanLainPage.tsx`

### Task 4: Frontend Redesign — Inventory, Transaksi & Master/Admin (Disjoint Batch)
- **Inventory:** `PenyesuaianStokPage.tsx`, `KonversiBarangPage.tsx`, `StokOpnamePage.tsx`, `StokTelurPage.tsx`
- **Transaksi & Curah:** `CommodityTransactionPage.tsx`, `PenjualanPage.tsx`, `CurahPakPriPage.tsx`
- **Master & Admin:** `ClientPage.tsx`, `BarangPage.tsx`, `KategoriPage.tsx`, `DetailKategoriPage.tsx`, `UserManagementPage.tsx`, `ActivityLogPage.tsx`, `ImportLegacyPage.tsx`

### Task 5: Full System & Live Web-UI Verification
- Run `npm run lint`, `npm run test`, `npm run build` in backend and `npx tsc --noEmit && npm run build` in frontend.
- Start MySQL (port 3306), Backend NestJS (`:4000`), and Frontend Vite (`:3000`).
- Verify API health and test the live web application end-to-end via the `browser` subagent (login, Welcome, Dashboard, Transaksi, Keuangan/Bon-Titipan, Reports/Laba Rugi & Aset, mobile responsiveness & console errors).
