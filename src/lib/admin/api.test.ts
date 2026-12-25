import type { AxiosRequestConfig } from "axios";

import { apiService, FeatureFlagKey, RiderDocumentDecision } from "@/services";
import * as api from "./api";
import { ReferralAudience, ReferralRewardKind } from "./referrals";

/**
 * Route contract for the typed namespaces.
 *
 * Every function in ./api.ts goes through a generated `apiService` method. The type-checker
 * already fails when a method disappears; this pins the rest of the contract — HTTP verb,
 * path, query and body — so a regenerated client that silently re-points a method (a backend
 * rename, a collision suffix, a moved route) fails here instead of 404ing in front of staff.
 *
 * The "every function has a case" test at the bottom means a new namespace function cannot
 * ship without a line in CASES.
 */
type Captured = { method: string; url: string; params?: Record<string, unknown>; data?: unknown };

const PAGE = {
  results: [{ _id: "x" }],
  totalRecords: 1,
  totalPages: 1,
  currentPage: 1,
  perPageLimit: 20,
  nextPage: null,
  previousPage: null,
};

let captured: Captured[] = [];
let nextResponse: unknown = PAGE;

beforeAll(() => {
  apiService.instance.defaults.adapter = async (config: AxiosRequestConfig) => {
    captured.push({
      method: (config.method ?? "get").toUpperCase(),
      url: config.url ?? "",
      params: config.params as Record<string, unknown> | undefined,
      data: typeof config.data === "string" ? JSON.parse(config.data) : config.data,
    });
    return { data: nextResponse, status: 200, statusText: "OK", headers: {}, config: config as never };
  };
});

beforeEach(() => {
  captured = [];
  nextResponse = PAGE;
});

type Case = {
  /** `namespace.fn` — must match an export of ./api.ts */
  name: string;
  call: () => Promise<unknown>;
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  path: string;
  params?: Record<string, unknown>;
  data?: unknown;
  /** Set when the function returns a Paged<T> (list) rather than the raw body. */
  paged?: boolean;
};

const P = "/api/v1";
const ID = "64b000000000000000000001";
const OTHER = "64b000000000000000000002";

const CASES: Case[] = [
  // stats
  {
    name: "stats.overview",
    call: () => api.stats.overview({ from: "2026-09-01", to: "2026-09-17" }),
    method: "GET",
    path: `${P}/admins/stats/overview`,
    params: { from: "2026-09-01", to: "2026-09-17" },
  },
  {
    name: "stats.series",
    call: () => api.stats.series({ from: "a", to: "b", bucket: "day" }),
    method: "GET",
    path: `${P}/admins/stats/series`,
    params: { from: "a", to: "b", bucket: "day" },
  },
  {
    name: "stats.testOrders",
    call: () => api.stats.testOrders({ from: "2026-09-01", to: "2026-09-17" }),
    method: "GET",
    path: `${P}/admins/stats/test-orders`,
    params: { from: "2026-09-01", to: "2026-09-17" },
  },
  {
    name: "stats.topRiders",
    call: () => api.stats.topRiders({ all: true, limit: 5 }),
    method: "GET",
    path: `${P}/admins/stats/top-riders`,
    params: { all: "true", limit: "5" },
  },
  {
    name: "stats.peakHours",
    call: () => api.stats.peakHours({ all: true }),
    method: "GET",
    path: `${P}/admins/stats/peak-hours`,
    params: { all: "true" },
  },
  { name: "stats.attention", call: () => api.stats.attention(), method: "GET", path: `${P}/admins/stats/attention` },
  {
    name: "stats.charges",
    call: () => api.stats.charges({ from: "a" }),
    method: "GET",
    path: `${P}/admins/stats/charges`,
    params: { from: "a" },
  },
  {
    name: "stats.chargesByRider",
    call: () => api.stats.chargesByRider({ page: 2, limit: 10 }),
    method: "GET",
    path: `${P}/admins/stats/charges/riders`,
    params: { page: "2", limit: "10" },
    paged: true,
  },
  {
    name: "stats.customers",
    call: () => api.stats.customers({ search: "ada" }),
    method: "GET",
    path: `${P}/admins/stats/customers`,
    params: { search: "ada" },
    paged: true,
  },
  {
    name: "stats.businesses",
    call: () => api.stats.businesses({ page: 1 }),
    method: "GET",
    path: `${P}/admins/stats/businesses`,
    params: { page: "1" },
    paged: true,
  },
  {
    name: "stats.providerFees",
    call: () => api.stats.providerFees({ from: "2026-09-01", to: "2026-09-30", bucket: "day" }),
    method: "GET",
    path: `${P}/admins/stats/provider-fees`,
    params: { from: "2026-09-01", to: "2026-09-30", bucket: "day" },
  },
  {
    name: "stats.providerFeeRows",
    call: () => api.stats.providerFeeRows({ all: true, page: 2, limit: 20, flow: "WITHDRAWAL" }),
    method: "GET",
    path: `${P}/admins/stats/provider-fees/rows`,
    params: { all: "true", page: "2", limit: "20", flow: "WITHDRAWAL" },
    paged: true,
  },
  {
    name: "stats.userOverview",
    call: () => api.stats.userOverview(ID, { all: true }),
    method: "GET",
    path: `${P}/admins/stats/users/${ID}/overview`,
    params: { all: "true" },
  },
  // rider stats
  {
    name: "riderStats.monthly",
    call: () => api.riderStats.monthly({ month: "2026-11", stateCode: "EN", minDeliveries: 5 }),
    method: "GET",
    path: `${P}/admins/riders/stats/monthly`,
    params: { month: "2026-11", stateCode: "EN", minDeliveries: "5" },
  },
  // rider insights
  {
    name: "riderInsights.overview",
    call: () => api.riderInsights.overview(ID, { from: "2026-09-01", to: "2026-09-30" }),
    method: "GET",
    path: `${P}/admins/riders/${ID}/insights/overview`,
    params: { dateRange: "2026-09-01,2026-09-30" },
  },
  {
    name: "riderInsights.earnings",
    call: () => api.riderInsights.earnings(ID, { all: true }, "week"),
    method: "GET",
    path: `${P}/admins/riders/${ID}/insights/earnings/series`,
    params: { dateRange: "2020-01-01", bucket: "week" },
  },
  {
    name: "riderInsights.map",
    call: () => api.riderInsights.map(ID, { from: "2026-09-01" }),
    method: "GET",
    path: `${P}/admins/riders/${ID}/insights/map`,
    params: { dateRange: "2026-09-01" },
  },
  {
    name: "riderInsights.rank",
    call: () => api.riderInsights.rank(ID, { from: "2026-09-01", to: "2026-09-30" }, "country"),
    method: "GET",
    path: `${P}/admins/riders/${ID}/insights/rank`,
    params: { dateRange: "2026-09-01,2026-09-30", scope: "country" },
  },
  {
    name: "riderInsights.achievements",
    call: () => api.riderInsights.achievements(ID),
    method: "GET",
    path: `${P}/admins/riders/${ID}/insights/achievements`,
  },
  {
    name: "riderInsights.profile",
    call: () => api.riderInsights.profile(ID, { from: "2026-09-01", to: "2026-09-30" }),
    method: "GET",
    path: `${P}/admins/riders/${ID}/insights/profile`,
    params: { dateRange: "2026-09-01,2026-09-30" },
  },
  // rider releases
  {
    name: "riderReleases.list",
    call: () => api.riderReleases.list(ID),
    method: "GET",
    path: `${P}/admins/riders/${ID}/releases`,
  },
  // auth / me
  {
    name: "auth.login",
    call: () => api.auth.login({ identifier: "a@b.c", password: "pw" }),
    method: "POST",
    path: `${P}/auth/admins/login`,
    data: { identifier: "a@b.c", password: "pw" },
  },
  {
    name: "auth.mfaChallenge",
    call: () => api.auth.mfaChallenge({ mfaToken: "t", code: "123456", trustDevice: true }),
    method: "POST",
    path: `${P}/auth/admins/mfa/challenge`,
    data: { mfaToken: "t", code: "123456", trustDevice: true },
  },
  {
    name: "auth.refresh",
    call: () => api.auth.refresh("rt"),
    method: "POST",
    path: `${P}/auth/admins/refresh`,
    data: { refreshToken: "rt" },
  },
  { name: "auth.logout", call: () => api.auth.logout(), method: "POST", path: `${P}/auth/admins/logout` },
  { name: "auth.sessions", call: () => api.auth.sessions(), method: "GET", path: `${P}/auth/admins/sessions` },
  {
    name: "auth.revokeSession",
    call: () => api.auth.revokeSession(ID),
    method: "DELETE",
    path: `${P}/auth/admins/sessions/${ID}`,
  },
  {
    name: "auth.revokeOtherSessions",
    call: () => api.auth.revokeOtherSessions(),
    method: "POST",
    path: `${P}/auth/admins/sessions/revoke-others`,
  },
  { name: "auth.mfaStatus", call: () => api.auth.mfaStatus(), method: "GET", path: `${P}/auth/admins/mfa/status` },
  { name: "auth.mfaSetup", call: () => api.auth.mfaSetup(), method: "POST", path: `${P}/auth/admins/mfa/totp/setup` },
  {
    name: "auth.mfaVerify",
    call: () => api.auth.mfaVerify("123456"),
    method: "POST",
    path: `${P}/auth/admins/mfa/totp/verify`,
    data: { code: "123456" },
  },
  {
    name: "auth.mfaDisable",
    call: () => api.auth.mfaDisable("ABCDE-FGHIJ"),
    method: "POST",
    path: `${P}/auth/admins/mfa/totp/disable`,
    data: { code: "ABCDE-FGHIJ" },
  },
  {
    name: "auth.regenerateRecoveryCodes",
    call: () => api.auth.regenerateRecoveryCodes("123456"),
    method: "POST",
    path: `${P}/auth/admins/mfa/recovery-codes/regenerate`,
    data: { code: "123456" },
  },
  {
    name: "auth.securityConfirm",
    call: () => api.auth.securityConfirm("tok"),
    method: "POST",
    path: `${P}/auth/admins/security/confirm`,
    data: { token: "tok" },
  },
  // sign-in lockouts
  {
    name: "security.lockout",
    call: () => api.security.lockout("ops@pickriders.com"),
    method: "GET",
    path: `${P}/admins/security/lockouts`,
    params: { email: "ops@pickriders.com" },
  },
  {
    name: "security.unlock",
    call: () => api.security.unlock("ops@pickriders.com"),
    method: "POST",
    path: `${P}/admins/security/lockouts/unlock`,
    data: { email: "ops@pickriders.com" },
  },
  // team
  { name: "staff.roles", call: () => api.staff.roles(), method: "GET", path: `${P}/admins/staff/roles` },
  { name: "staff.summary", call: () => api.staff.summary(), method: "GET", path: `${P}/admins/staff/summary` },
  {
    name: "staff.list",
    call: () => api.staff.list({ search: "ada", role: "ADMIN", mfa: "DISABLED", page: 2, limit: "" }),
    method: "GET",
    path: `${P}/admins/staff`,
    params: { search: "ada", role: "ADMIN", mfa: "DISABLED", page: "2" },
    paged: true,
  },
  { name: "staff.get", call: () => api.staff.get(ID), method: "GET", path: `${P}/admins/staff/${ID}` },
  {
    name: "staff.activity",
    call: () => api.staff.activity(ID),
    method: "GET",
    path: `${P}/admins/staff/${ID}/activity`,
  },
  {
    name: "staff.updateRoles",
    call: () => api.staff.updateRoles(ID, ["PLATFORM_FINANCE", "PLATFORM_MANAGER"]),
    method: "PATCH",
    path: `${P}/admins/staff/${ID}/roles`,
    data: { roles: ["PLATFORM_FINANCE", "PLATFORM_MANAGER"] },
  },
  {
    name: "staff.setStatus",
    call: () => api.staff.setStatus(ID, "SUSPENDED"),
    method: "PATCH",
    path: `${P}/admins/staff/${ID}/status`,
    data: { status: "SUSPENDED" },
  },
  {
    name: "staff.signOut",
    call: () => api.staff.signOut(ID),
    method: "POST",
    path: `${P}/admins/staff/${ID}/sign-out`,
  },
  {
    name: "staff.resetMfa",
    call: () => api.staff.resetMfa(ID),
    method: "POST",
    path: `${P}/admins/staff/${ID}/reset-mfa`,
  },
  { name: "staff.remove", call: () => api.staff.remove(ID), method: "DELETE", path: `${P}/admins/staff/${ID}` },
  {
    name: "staffInvitations.list",
    call: () => api.staffInvitations.list({ status: "EXPIRED", search: "" }),
    method: "GET",
    path: `${P}/admins/staff-invitations`,
    params: { status: "EXPIRED" },
  },
  {
    name: "staffInvitations.create",
    call: () =>
      api.staffInvitations.create({ emails: ["bola@gmail.com"], roles: ["PLATFORM_OPERATION"], message: "Hi" }),
    method: "POST",
    path: `${P}/admins/staff-invitations`,
    data: { emails: ["bola@gmail.com"], roles: ["PLATFORM_OPERATION"], message: "Hi" },
  },
  {
    name: "staffInvitations.update",
    call: () => api.staffInvitations.update(ID, { roles: ["ADMIN"], message: "" }),
    method: "PATCH",
    path: `${P}/admins/staff-invitations/${ID}`,
    data: { roles: ["ADMIN"], message: "" },
  },
  {
    name: "staffInvitations.resend",
    call: () => api.staffInvitations.resend(ID),
    method: "POST",
    path: `${P}/admins/staff-invitations/${ID}/resend`,
  },
  {
    name: "staffInvitations.revoke",
    call: () => api.staffInvitations.revoke(ID),
    method: "DELETE",
    path: `${P}/admins/staff-invitations/${ID}`,
  },
  {
    name: "staffInvitations.preview",
    call: () => api.staffInvitations.preview("tok"),
    method: "POST",
    path: `${P}/staff-invitations/preview`,
    data: { token: "tok" },
  },
  {
    name: "staffInvitations.accept",
    call: () => api.staffInvitations.accept("tok", { firstname: "Bola", lastname: "Ade", password: "pw-123456" }),
    method: "POST",
    path: `${P}/staff-invitations/accept`,
    data: { firstname: "Bola", lastname: "Ade", password: "pw-123456", token: "tok" },
  },
  {
    name: "staffInvitations.decline",
    call: () => api.staffInvitations.decline("tok", "Wrong person"),
    method: "POST",
    path: `${P}/staff-invitations/decline`,
    data: { token: "tok", reason: "Wrong person" },
  },
  { name: "me.get", call: () => api.me.get(), method: "GET", path: `${P}/admins/users/me` },
  {
    name: "me.changePassword",
    call: () => api.me.changePassword({ oldPassword: "a", newPassword: "b", confirmPassword: "b" }),
    method: "PATCH",
    path: `${P}/admins/users/me/password-change`,
    data: { oldPassword: "a", newPassword: "b", confirmPassword: "b" },
  },
  {
    name: "me.updatePhoto",
    call: () => api.me.updatePhoto({ photo: "data:" }),
    method: "PATCH",
    path: `${P}/admins/users/me/update-profile-photo`,
    data: { photo: "data:" },
  },
  { name: "me.preferences", call: () => api.me.preferences(), method: "GET", path: `${P}/admins/users/me/preferences` },
  {
    name: "me.updatePreferences",
    call: () => api.me.updatePreferences({ theme: "dark" }),
    method: "PATCH",
    path: `${P}/admins/users/me/preferences`,
    data: { theme: "dark" },
  },
  { name: "me.profile", call: () => api.me.profile(), method: "GET", path: `${P}/admins/profile` },
  {
    name: "me.updateName",
    call: () => api.me.updateName({ firstname: "Ada", lastname: "Obi" }),
    method: "PATCH",
    path: `${P}/admins/profile/name`,
    data: { firstname: "Ada", lastname: "Obi" },
  },
  {
    name: "me.startContactChange",
    call: () => api.me.startContactChange("email", { value: "new@pickriders.com", password: "pw" }),
    method: "POST",
    path: `${P}/admins/profile/email`,
    data: { email: "new@pickriders.com", password: "pw" },
  },
  {
    name: "me.startContactChange",
    call: () => api.me.startContactChange("phone", { value: "08032222222", password: "pw" }),
    method: "POST",
    path: `${P}/admins/profile/phone`,
    data: { phone: "08032222222", password: "pw" },
  },
  {
    name: "me.confirmContactChange",
    call: () => api.me.confirmContactChange("email", "123456"),
    method: "POST",
    path: `${P}/admins/profile/email/confirm`,
    data: { code: "123456" },
  },
  {
    name: "me.confirmContactChange",
    call: () => api.me.confirmContactChange("phone", "123456"),
    method: "POST",
    path: `${P}/admins/profile/phone/confirm`,
    data: { code: "123456" },
  },
  {
    name: "me.cancelContactChange",
    call: () => api.me.cancelContactChange("email"),
    method: "DELETE",
    path: `${P}/admins/profile/email`,
  },
  {
    name: "me.cancelContactChange",
    call: () => api.me.cancelContactChange("phone"),
    method: "DELETE",
    path: `${P}/admins/profile/phone`,
  },
  // users
  {
    name: "users.list",
    call: () => api.users.list({ isRider: true, page: 1 }),
    method: "GET",
    path: `${P}/admins/users`,
    params: { isRider: "true", page: "1" },
    paged: true,
  },
  { name: "users.get", call: () => api.users.get(ID), method: "GET", path: `${P}/admins/users/${ID}` },
  { name: "users.wallets", call: () => api.users.wallets(ID), method: "GET", path: `${P}/admins/users/${ID}/wallets` },
  {
    name: "users.create",
    call: () => api.users.create({ email: "x" }),
    method: "POST",
    path: `${P}/admins/users`,
    data: { email: "x" },
  },
  {
    name: "users.updateStatus",
    call: () => api.users.updateStatus(ID, { status: "SUSPENDED", reason: "r" }),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/status`,
    data: { status: "SUSPENDED", reason: "r" },
  },
  {
    name: "users.adjustWallet",
    call: () => api.users.adjustWallet(ID, { amount: 100, type: "CREDIT", reason: "r" }),
    method: "POST",
    path: `${P}/admins/users/${ID}/wallets/adjust`,
    data: { amount: 100, type: "CREDIT", reason: "r" },
  },
  {
    name: "users.refund",
    call: () => api.users.refund(ID, { orderId: OTHER, amount: 5, reason: "r" }),
    method: "POST",
    path: `${P}/admins/users/${ID}/refund`,
    data: { orderId: OTHER, amount: 5, reason: "r" },
  },
  {
    name: "users.refundableOrders",
    call: () => api.users.refundableOrders(ID, "PR-1"),
    method: "GET",
    path: `${P}/admins/users/${ID}/refundable-orders`,
    params: { limit: "50", search: "PR-1" },
  },
  {
    name: "users.updatePhone",
    call: () => api.users.updatePhone(ID, { phone: "0801" }),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/phone`,
    data: { phone: "0801" },
  },
  {
    name: "users.setDispatch",
    call: () => api.users.setDispatch(ID, { paused: true }),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/dispatch`,
    data: { paused: true },
  },
  {
    name: "users.removePhoto",
    call: () => api.users.removePhoto(ID),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/photo/remove`,
  },
  {
    name: "users.licenceVerify",
    call: () => api.users.licenceVerify(ID, { number: "1" }),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/drivers-license/verify`,
    data: { number: "1" },
  },
  {
    name: "users.licenceApprove",
    call: () => api.users.licenceApprove(ID),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/drivers-license/approve`,
  },
  {
    name: "users.licenceUpdate",
    call: () => api.users.licenceUpdate(ID, { status: "APPROVE" }),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/drivers-license/update`,
    data: { status: "APPROVE" },
  },
  {
    name: "users.settlementAccount",
    call: () => api.users.settlementAccount(ID, OTHER, { bankCode: "058" }),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/wallets/${OTHER}/settlement-account`,
    data: { bankCode: "058" },
  },
  {
    name: "users.setWithdrawalRestriction",
    call: () => api.users.setWithdrawalRestriction(ID, { restricted: true, reason: "DISPUTE", note: "n" }),
    method: "PATCH",
    path: `${P}/admins/users/${ID}/withdrawal-restriction`,
    data: { restricted: true, reason: "DISPUTE", note: "n" },
  },
  {
    name: "users.erasureBlockers",
    call: () => api.users.erasureBlockers(ID),
    method: "GET",
    path: `${P}/admins/users/${ID}/erasure-blockers`,
  },
  {
    name: "users.erase",
    call: () => api.users.erase(ID, { reason: "GDPR request", note: "ticket 12" }),
    method: "POST",
    path: `${P}/admins/users/${ID}/erase`,
    data: { reason: "GDPR request", note: "ticket 12" },
  },
  // orders
  {
    name: "orders.list",
    call: () => api.orders.list({ status: "INITIATED", search: "PR", sortBy: "scheduledFor", releasedOnly: true }),
    method: "GET",
    path: `${P}/admins/orders`,
    params: { status: "INITIATED", search: "PR", sortBy: "scheduledFor", releasedOnly: "true" },
    paged: true,
  },
  { name: "orders.get", call: () => api.orders.get(ID), method: "GET", path: `${P}/admins/orders/${ID}` },
  { name: "orders.offers", call: () => api.orders.offers(ID), method: "GET", path: `${P}/admins/orders/${ID}/offers` },
  {
    name: "orders.messages",
    call: () => api.orders.messages(ID),
    method: "GET",
    path: `${P}/admins/orders/${ID}/messages`,
  },
  {
    name: "orders.riderHistory",
    call: () => api.orders.riderHistory(ID),
    method: "GET",
    path: `${P}/admins/orders/${ID}/rider-history`,
  },
  {
    name: "orders.cancel",
    call: () => api.orders.cancel(ID, { reason: "r" }),
    method: "POST",
    path: `${P}/admins/orders/${ID}/cancel`,
    data: { reason: "r" },
  },
  {
    name: "orders.ringRiders",
    call: () => api.orders.ringRiders(ID),
    method: "POST",
    path: `${P}/admins/orders/${ID}/ring-riders`,
  },
  {
    name: "orders.updateStatus",
    call: () => api.orders.updateStatus(ID, { status: "COMPLETED" }),
    method: "PATCH",
    path: `${P}/admins/orders/${ID}/status`,
    data: { status: "COMPLETED" },
  },
  // transactions
  {
    name: "transactions.list",
    call: () => api.transactions.list({ search: "ref" }),
    method: "GET",
    path: `${P}/admins/transactions`,
    params: { search: "ref" },
    paged: true,
  },
  {
    name: "transactions.get",
    call: () => api.transactions.get(ID),
    method: "GET",
    path: `${P}/admins/transactions/${ID}`,
  },
  {
    name: "transactions.summary",
    call: () => api.transactions.summary({ dateRange: "a,b" }),
    method: "GET",
    path: `${P}/admins/transactions/metrics/summary`,
    params: { dateRange: "a,b" },
  },
  {
    name: "transactions.externalPayments",
    call: () => api.transactions.externalPayments(),
    method: "GET",
    path: `${P}/admins/transactions/metrics/external-payments`,
    params: {},
  },
  // reviews
  {
    name: "reviews.list",
    call: () => api.reviews.list({ riderId: ID, expand: 1 }),
    method: "GET",
    path: `${P}/reviews`,
    params: { riderId: ID, expand: "1" },
    paged: true,
  },
  // vehicles
  {
    name: "vehicles.list",
    call: () => api.vehicles.list({ status: "PENDING" }),
    method: "GET",
    path: `${P}/admins/vehicles`,
    params: { status: "PENDING" },
    paged: true,
  },
  { name: "vehicles.get", call: () => api.vehicles.get(ID), method: "GET", path: `${P}/admins/vehicles/${ID}` },
  {
    name: "vehicles.create",
    call: () => api.vehicles.create(ID, { make: "Bajaj" }),
    method: "POST",
    path: `${P}/admins/vehicles/${ID}/create`,
    data: { make: "Bajaj" },
  },
  {
    name: "vehicles.verify",
    call: () => api.vehicles.verify(ID, OTHER),
    method: "PATCH",
    path: `${P}/admins/vehicles/${ID}/users/${OTHER}/verify`,
  },
  {
    name: "vehicles.reject",
    call: () => api.vehicles.reject(ID, OTHER, { reason: "r" }),
    method: "PATCH",
    path: `${P}/admins/vehicles/${ID}/users/${OTHER}/reject`,
    data: { reason: "r" },
  },
  {
    name: "vehicles.suspend",
    call: () => api.vehicles.suspend(ID, OTHER, { reason: "r" }),
    method: "PATCH",
    path: `${P}/admins/vehicles/${ID}/users/${OTHER}/suspend`,
    data: { reason: "r" },
  },
  {
    name: "vehicles.remove",
    call: () => api.vehicles.remove(ID),
    method: "DELETE",
    path: `${P}/admins/vehicles/${ID}`,
  },
  // businesses
  { name: "businesses.get", call: () => api.businesses.get(ID), method: "GET", path: `${P}/businesses/${ID}` },
  {
    name: "businesses.orders",
    call: () => api.businesses.orders(ID, { page: 1 }),
    method: "GET",
    path: `${P}/businesses/${ID}/orders`,
    params: { page: "1" },
    paged: true,
  },
  {
    name: "businesses.users",
    call: () => api.businesses.users(ID, { role: "BUSINESS_RIDER" }),
    method: "GET",
    path: `${P}/businesses/${ID}/users`,
    params: { role: "BUSINESS_RIDER" },
    paged: true,
  },
  {
    name: "businesses.vehicles",
    call: () => api.businesses.vehicles(ID, {}),
    method: "GET",
    path: `${P}/businesses/${ID}/vehicles`,
    params: {},
    paged: true,
  },
  {
    name: "businesses.transactions",
    call: () => api.businesses.transactions(ID, { type: "CREDIT" }),
    method: "GET",
    path: `${P}/businesses/${ID}/transactions`,
    params: { type: "CREDIT" },
    paged: true,
  },
  {
    name: "businesses.wallets",
    call: () => api.businesses.wallets(ID),
    method: "GET",
    path: `${P}/businesses/${ID}/wallets`,
  },
  {
    name: "businesses.orderStatistics",
    call: () => api.businesses.orderStatistics(ID, { dateRange: "a,b" }),
    method: "GET",
    path: `${P}/businesses/${ID}/order-statistics`,
    params: { dateRange: "a,b" },
  },
  {
    name: "businesses.suspendUser",
    call: () => api.businesses.suspendUser(ID, OTHER),
    method: "PATCH",
    path: `${P}/businesses/${ID}/users/${OTHER}/suspend`,
  },
  {
    name: "businesses.unsuspendUser",
    call: () => api.businesses.unsuspendUser(ID, OTHER),
    method: "PATCH",
    path: `${P}/businesses/${ID}/users/${OTHER}/unsuspend`,
  },
  {
    name: "businesses.removeUser",
    call: () => api.businesses.removeUser(ID, OTHER),
    method: "DELETE",
    path: `${P}/businesses/${ID}/users/${OTHER}`,
  },
  {
    name: "businesses.updatePreferences",
    call: () => api.businesses.updatePreferences(ID, { a: 1 }),
    method: "PATCH",
    path: `${P}/businesses/${ID}/preferences`,
    data: { a: 1 },
  },
  // finance
  {
    name: "finance.platformWallet",
    call: () => api.finance.platformWallet(),
    method: "GET",
    path: `${P}/admins/wallets/platform-wallet`,
  },
  {
    name: "finance.status",
    call: () => api.finance.status(),
    method: "GET",
    path: `${P}/admins/wallets/finance-status`,
  },
  { name: "finance.banks", call: () => api.finance.banks(), method: "GET", path: `${P}/admins/wallets/banks` },
  {
    name: "finance.updateSettlement",
    call: () => api.finance.updateSettlement({ accountNumber: "1", bankCode: "058" }),
    method: "POST",
    path: `${P}/admins/wallets/platform-wallet/settlement`,
    data: { accountNumber: "1", bankCode: "058" },
  },
  {
    name: "finance.setPin",
    call: () => api.finance.setPin({ pin: "1234" }),
    method: "POST",
    path: `${P}/admins/wallets/pin`,
    data: { pin: "1234" },
  },
  {
    name: "finance.payout",
    call: () => api.finance.payout({ amount: 1, pin: "1234" }),
    method: "POST",
    path: `${P}/admins/wallets/platform-wallet/payout`,
    data: { amount: 1, pin: "1234" },
  },
  {
    name: "finance.transfer",
    call: () => api.finance.transfer({ userId: ID, amount: 1, pin: "1234", reason: "r" }),
    method: "POST",
    path: `${P}/admins/wallets/platform-wallet/transfer`,
    data: { userId: ID, amount: 1, pin: "1234", reason: "r" },
  },
  // messaging
  {
    name: "messaging.estimate",
    call: () => api.messaging.estimate({ audience: "RIDERS", filters: { onlineOnly: true } }),
    method: "POST",
    path: `${P}/admins/notifications/broadcasts/estimate`,
    data: { audience: "RIDERS", filters: { onlineOnly: true } },
  },
  {
    name: "messaging.send",
    call: () => api.messaging.send({ audience: "CUSTOMERS", channels: ["PUSH"], subject: "s", message: "m" }),
    method: "POST",
    path: `${P}/admins/notifications/broadcasts`,
    data: { audience: "CUSTOMERS", channels: ["PUSH"], subject: "s", message: "m" },
  },
  {
    name: "messaging.broadcasts",
    call: () => api.messaging.broadcasts({ page: 1 }),
    method: "GET",
    path: `${P}/admins/notifications/broadcasts`,
    params: { page: "1" },
    paged: true,
  },
  {
    name: "messaging.broadcast",
    call: () => api.messaging.broadcast(ID),
    method: "GET",
    path: `${P}/admins/notifications/broadcasts/${ID}`,
  },
  {
    name: "messaging.log",
    call: () => api.messaging.log({ broadcastId: ID }),
    method: "GET",
    path: `${P}/admins/notifications/log`,
    params: { broadcastId: ID },
    paged: true,
  },
  // admin section
  {
    name: "admin.teams",
    call: () => api.admin.teams({ page: 1 }),
    method: "GET",
    path: `${P}/admins/teams`,
    params: { page: "1" },
    paged: true,
  },
  {
    name: "admin.createTeam",
    call: () => api.admin.createTeam({ name: "Ops" }),
    method: "POST",
    path: `${P}/admins/teams`,
    data: { name: "Ops" },
  },
  {
    name: "admin.auditLogs",
    call: () => api.admin.auditLogs({ page: 1 }),
    method: "GET",
    path: `${P}/audit-logs`,
    params: { page: "1" },
    paged: true,
  },
  {
    name: "admin.dataLogs",
    call: () => api.admin.dataLogs({ level: "error" }),
    method: "GET",
    path: `${P}/datalogs`,
    params: { level: "error" },
    paged: true,
  },
  {
    name: "admin.reviews",
    call: () => api.admin.reviews({}),
    method: "GET",
    path: `${P}/reviews`,
    params: {},
    paged: true,
  },
  {
    name: "adminLogs.auditLogs",
    call: () => api.adminLogs.auditLogs({ page: 2 }),
    method: "GET",
    path: `${P}/audit-logs`,
    params: { page: "2" },
    paged: true,
  },
  {
    name: "adminLogs.dataLogs",
    call: () => api.adminLogs.dataLogs({ page: 2 }),
    method: "GET",
    path: `${P}/datalogs`,
    params: { page: "2" },
    paged: true,
  },
  // settings
  {
    name: "settings.countries",
    call: () => api.settings.countries(),
    method: "GET",
    path: `${P}/admin-configs/countries`,
    params: { limit: "100" },
  },
  {
    name: "settings.country",
    call: () => api.settings.country(ID),
    method: "GET",
    path: `${P}/admin-configs/countries/${ID}`,
  },
  {
    name: "settings.createCountry",
    call: () => api.settings.createCountry({ name: "NG" }),
    method: "POST",
    path: `${P}/admin-configs/countries`,
    data: { name: "NG" },
  },
  {
    name: "settings.updateCountry",
    call: () => api.settings.updateCountry(ID, { isActive: true }),
    method: "PATCH",
    path: `${P}/admin-configs/countries/${ID}`,
    data: { isActive: true },
  },
  {
    name: "settings.states",
    call: () => api.settings.states(ID),
    method: "GET",
    path: `${P}/admin-configs/countries/${ID}/states`,
  },
  {
    name: "settings.state",
    call: () => api.settings.state(ID, OTHER),
    method: "GET",
    path: `${P}/admin-configs/countries/${ID}/states/${OTHER}`,
  },
  {
    name: "settings.createState",
    call: () => api.settings.createState(ID, { name: "Lagos", code: "LA" }),
    method: "POST",
    path: `${P}/admin-configs/countries/${ID}/states`,
    data: [{ name: "Lagos", code: "LA" }],
  },
  {
    name: "settings.updateState",
    call: () => api.settings.updateState(ID, OTHER, { isActive: false }),
    method: "PATCH",
    path: `${P}/admin-configs/countries/${ID}/states/${OTHER}`,
    data: { isActive: false },
  },
  {
    name: "settings.deliveryPricing",
    call: () => api.settings.deliveryPricing(),
    method: "GET",
    path: `${P}/admin-configs/delivery-pricing`,
  },
  {
    name: "platformSettings.get",
    call: () => api.platformSettings.get(),
    method: "GET",
    path: `${P}/admin-configs/platform-settings`,
  },
  {
    name: "platformSettings.update",
    call: () => api.platformSettings.update({ supportEmails: ["ops@pickriders.com"] }),
    method: "PATCH",
    path: `${P}/admin-configs/platform-settings`,
    data: { supportEmails: ["ops@pickriders.com"] },
  },
  {
    name: "featureFlags.list",
    call: () => api.featureFlags.list(),
    method: "GET",
    path: `${P}/admins/feature-flags`,
  },
  {
    name: "featureFlags.setEnabled",
    call: () => api.featureFlags.setEnabled(FeatureFlagKey.DeveloperApiBidding, true),
    method: "PATCH",
    path: `${P}/admins/feature-flags/developer-api-bidding`,
    data: { enabled: true },
  },
  {
    name: "riderDocuments.types",
    call: () => api.riderDocuments.types(),
    method: "GET",
    path: `${P}/admins/rider-documents/types`,
  },
  {
    name: "riderDocuments.createType",
    call: () => api.riderDocuments.createType({ key: "lasdri-card", name: "LASDRI card", hasExpiry: true }),
    method: "POST",
    path: `${P}/admins/rider-documents/types`,
    data: { key: "lasdri-card", name: "LASDRI card", hasExpiry: true },
  },
  {
    name: "riderDocuments.updateType",
    call: () => api.riderDocuments.updateType("lasdri-card", { active: false }),
    method: "PATCH",
    path: `${P}/admins/rider-documents/types/lasdri-card`,
    data: { active: false },
  },
  {
    name: "riderDocuments.stateRules",
    call: () => api.riderDocuments.stateRules(ID),
    method: "GET",
    path: `${P}/admins/rider-documents/states/${ID}`,
  },
  {
    name: "riderDocuments.setStateRules",
    call: () => api.riderDocuments.setStateRules(ID, { typeKeys: ["drivers-licence"], reminderDays: [30, 7] }),
    method: "PUT",
    path: `${P}/admins/rider-documents/states/${ID}`,
    data: { typeKeys: ["drivers-licence"], reminderDays: [30, 7] },
  },
  {
    name: "riderDocuments.queue",
    call: () => api.riderDocuments.queue({ page: 2, typeKey: "drivers-licence" }),
    method: "GET",
    path: `${P}/admins/rider-documents/queue`,
    params: { page: "2", typeKey: "drivers-licence" },
    paged: true,
  },
  {
    name: "riderDocuments.expiring",
    call: () => api.riderDocuments.expiring({ days: 30 }),
    method: "GET",
    path: `${P}/admins/rider-documents/expiring`,
    params: { days: "30" },
    paged: true,
  },
  {
    name: "riderDocuments.rider",
    call: () => api.riderDocuments.rider(ID),
    method: "GET",
    path: `${P}/admins/rider-documents/riders/${ID}`,
  },
  {
    name: "riderDocuments.review",
    call: () =>
      api.riderDocuments.review(ID, "drivers-licence", { decision: RiderDocumentDecision.REJECT, comment: "Blurred" }),
    method: "PATCH",
    path: `${P}/admins/rider-documents/riders/${ID}/drivers-licence/review`,
    data: { decision: "REJECT", comment: "Blurred" },
  },
  {
    name: "settingsExtra.createStates",
    call: () => api.settingsExtra.createStates(ID, [{ name: "Ogun", code: "OG" }]),
    method: "POST",
    path: `${P}/admin-configs/countries/${ID}/states`,
    data: [{ name: "Ogun", code: "OG" }],
  },
  // delivery price
  {
    name: "deliveryPrice.analytics",
    call: () => api.deliveryPrice.analytics({ from: "a", to: "b" }),
    method: "GET",
    path: `${P}/delivery-price/admin/analytics`,
    params: { from: "a", to: "b" },
  },
  {
    name: "deliveryPrice.config",
    call: () => api.deliveryPrice.config(),
    method: "GET",
    path: `${P}/delivery-price/admin/config`,
  },
  {
    name: "deliveryPrice.updateConfig",
    call: () => api.deliveryPrice.updateConfig({ fuelPrice: 1 }),
    method: "PATCH",
    path: `${P}/delivery-price/admin/config`,
    data: { fuelPrice: 1 },
  },
  // coupons
  {
    name: "coupons.list",
    call: () => api.coupons.list({ lifecycle: "live" }),
    method: "GET",
    path: `${P}/admins/coupons`,
    params: { lifecycle: "live" },
    paged: true,
  },
  { name: "coupons.summary", call: () => api.coupons.summary(), method: "GET", path: `${P}/admins/coupons/summary` },
  { name: "coupons.get", call: () => api.coupons.get(ID), method: "GET", path: `${P}/admins/coupons/${ID}` },
  {
    name: "coupons.usages",
    call: () => api.coupons.usages(ID, { page: 1 }),
    method: "GET",
    path: `${P}/admins/coupons/${ID}/usages`,
    params: { page: "1" },
    paged: true,
  },
  {
    name: "coupons.create",
    call: () => api.coupons.create({ code: "X" } as never),
    method: "POST",
    path: `${P}/admins/coupons`,
    data: { code: "X" },
  },
  {
    name: "coupons.update",
    call: () => api.coupons.update(ID, { isActive: false } as never),
    method: "PATCH",
    path: `${P}/admins/coupons/${ID}`,
    data: { isActive: false },
  },
  {
    name: "coupons.deactivate",
    call: () => api.coupons.deactivate("WELCOME"),
    method: "PATCH",
    path: `${P}/admins/coupons/WELCOME/deactivate`,
  },
  {
    name: "coupons.groups",
    call: () => api.coupons.groups({ search: "vip" }),
    method: "GET",
    path: `${P}/admins/coupons/groups`,
    params: { search: "vip" },
    paged: true,
  },
  { name: "coupons.group", call: () => api.coupons.group(ID), method: "GET", path: `${P}/admins/coupons/groups/${ID}` },
  {
    name: "coupons.createGroup",
    call: () => api.coupons.createGroup({ name: "VIP", couponCodes: ["A"] }),
    method: "POST",
    path: `${P}/admins/coupons/groups`,
    data: { name: "VIP", couponCodes: ["A"] },
  },
  {
    name: "coupons.updateGroup",
    call: () => api.coupons.updateGroup(ID, { name: "VIP2" }),
    method: "PATCH",
    path: `${P}/admins/coupons/groups/${ID}`,
    data: { name: "VIP2" },
  },
  {
    name: "coupons.addGroupUsers",
    call: () => api.coupons.addGroupUsers(ID, [OTHER]),
    method: "PATCH",
    path: `${P}/admins/coupons/groups/${ID}/add`,
    data: { userIds: [OTHER] },
  },
  {
    name: "coupons.removeGroupUsers",
    call: () => api.coupons.removeGroupUsers(ID, [OTHER]),
    method: "PATCH",
    path: `${P}/admins/coupons/groups/${ID}/remove`,
    data: { userIds: [OTHER] },
  },
  // achievements
  {
    name: "achievements.catalogue",
    call: () => api.achievements.catalogue(),
    method: "GET",
    path: `${P}/admins/achievements`,
  },
  {
    name: "achievements.summary",
    call: () => api.achievements.summary(),
    method: "GET",
    path: `${P}/admins/achievements/summary`,
  },
  {
    name: "achievements.unlocks",
    call: () => api.achievements.unlocks({ key: "FIRST_ORDER" }),
    method: "GET",
    path: `${P}/admins/achievements/unlocks`,
    params: { key: "FIRST_ORDER" },
    paged: true,
  },
  {
    name: "achievements.forUser",
    call: () => api.achievements.forUser(ID),
    method: "GET",
    path: `${P}/admins/achievements/users/${ID}`,
  },
  {
    name: "achievements.grant",
    call: () => api.achievements.grant(ID, { key: "FIRST_ORDER" }),
    method: "POST",
    path: `${P}/admins/achievements/users/${ID}/grant`,
    data: { key: "FIRST_ORDER" },
  },
  {
    name: "achievements.revoke",
    call: () => api.achievements.revoke(ID, "FIRST_ORDER"),
    method: "DELETE",
    path: `${P}/admins/achievements/users/${ID}/FIRST_ORDER`,
  },
  {
    name: "stats.customersOverview",
    call: () => api.stats.customersOverview({ from: "2026-09-01", to: "2026-09-07", bucket: "day" }),
    method: "GET",
    path: `${P}/admins/stats/customers/overview`,
    params: { from: "2026-09-01", to: "2026-09-07", bucket: "day" },
  },
  // issues
  {
    name: "issues.list",
    call: () => api.issues.list({ status: "OPEN,IN_REVIEW" }),
    method: "GET",
    path: `${P}/admins/issues`,
    params: { status: "OPEN,IN_REVIEW" },
    paged: true,
  },
  { name: "issues.summary", call: () => api.issues.summary(), method: "GET", path: `${P}/admins/issues/summary` },
  { name: "issues.get", call: () => api.issues.get(ID), method: "GET", path: `${P}/admins/issues/${ID}` },
  {
    name: "issues.forUser",
    call: () => api.issues.forUser(ID, { page: 1 }),
    method: "GET",
    path: `${P}/admins/issues/users/${ID}`,
    params: { page: "1" },
    paged: true,
  },
  {
    name: "issues.updateStatus",
    call: () => api.issues.updateStatus(ID, { status: "RESOLVED", resolution: "done" }),
    method: "PATCH",
    path: `${P}/admins/issues/${ID}/status`,
    data: { status: "RESOLVED", resolution: "done" },
  },
  {
    name: "issues.assign",
    call: () => api.issues.assign(ID, OTHER),
    method: "PATCH",
    path: `${P}/admins/issues/${ID}/assign`,
    data: { adminId: OTHER },
  },
  {
    name: "issues.updatePriority",
    call: () => api.issues.updatePriority(ID, "HIGH"),
    method: "PATCH",
    path: `${P}/admins/issues/${ID}/priority`,
    data: { priority: "HIGH" },
  },
  {
    name: "issues.addNote",
    call: () => api.issues.addNote(ID, "hi"),
    method: "POST",
    path: `${P}/admins/issues/${ID}/notes`,
    data: { note: "hi" },
  },
  // announcements
  {
    name: "announcements.list",
    call: () => api.announcements.list({ status: "ACTIVE", audience: "RIDERS" }),
    method: "GET",
    path: `${P}/admins/announcements`,
    params: { status: "ACTIVE", audience: "RIDERS" },
    paged: true,
  },
  {
    name: "announcements.summary",
    call: () => api.announcements.summary(),
    method: "GET",
    path: `${P}/admins/announcements/summary`,
  },
  {
    name: "announcements.screens",
    call: () => api.announcements.screens(),
    method: "GET",
    path: `${P}/admins/announcements/screens`,
  },
  {
    name: "announcements.get",
    call: () => api.announcements.get(ID),
    method: "GET",
    path: `${P}/admins/announcements/${ID}`,
  },
  {
    name: "announcements.receipts",
    call: () => api.announcements.receipts(ID, { state: "pending" }),
    method: "GET",
    path: `${P}/admins/announcements/${ID}/receipts`,
    params: { state: "pending" },
    paged: true,
  },
  {
    name: "announcements.create",
    call: () => api.announcements.create({ title: "t", body: "b", audience: api.AnnouncementAudience.CUSTOMERS }),
    method: "POST",
    path: `${P}/admins/announcements`,
    data: { title: "t", body: "b", audience: "CUSTOMERS" },
  },
  {
    name: "announcements.update",
    call: () => api.announcements.update(ID, { title: "t2" }),
    method: "PATCH",
    path: `${P}/admins/announcements/${ID}`,
    data: { title: "t2" },
  },
  {
    name: "announcements.setStatus",
    call: () => api.announcements.setStatus(ID, api.AnnouncementStatus.ACTIVE),
    method: "PATCH",
    path: `${P}/admins/announcements/${ID}/status`,
    data: { status: "ACTIVE" },
  },
  {
    name: "announcements.remove",
    call: () => api.announcements.remove(ID),
    method: "DELETE",
    path: `${P}/admins/announcements/${ID}`,
  },
  // referrals
  {
    name: "referrals.programs",
    call: () => api.referrals.programs({ countryCode: "NG", audience: "RIDER", status: "" }),
    method: "GET",
    path: `${P}/admins/referrals/programs`,
    params: { countryCode: "NG", audience: "RIDER" },
  },
  {
    name: "referrals.program",
    call: () => api.referrals.program(ID),
    method: "GET",
    path: `${P}/admins/referrals/programs/${ID}`,
  },
  {
    name: "referrals.createProgram",
    call: () =>
      api.referrals.createProgram({
        countryCode: "NG",
        audience: ReferralAudience.RIDER,
        name: "n",
        headline: "h",
        description: "d",
        referrerReward: { kind: ReferralRewardKind.WALLET_CASH, amount: 50000 },
        refereeReward: { kind: ReferralRewardKind.NONE },
        qualify: { completionsRequired: 3, withinDays: 30 },
      }),
    method: "POST",
    path: `${P}/admins/referrals/programs`,
    data: {
      countryCode: "NG",
      audience: "RIDER",
      name: "n",
      headline: "h",
      description: "d",
      referrerReward: { kind: "WALLET_CASH", amount: 50000 },
      refereeReward: { kind: "NONE" },
      qualify: { completionsRequired: 3, withinDays: 30 },
    },
  },
  {
    name: "referrals.updateProgram",
    call: () =>
      api.referrals.updateProgram(ID, {
        name: "n",
        headline: "h",
        description: "d",
        terms: "",
        shareMessage: "",
        referrerReward: { kind: ReferralRewardKind.WALLET_CASH, amount: 50000 },
        refereeReward: { kind: ReferralRewardKind.NONE },
        qualify: { completionsRequired: 3, withinDays: 30 },
        maxRewardsPerReferrer: null,
        maxRewards: 100,
        startsAt: null,
        endsAt: null,
      }),
    method: "PATCH",
    path: `${P}/admins/referrals/programs/${ID}`,
    data: {
      name: "n",
      headline: "h",
      description: "d",
      terms: "",
      shareMessage: "",
      referrerReward: { kind: "WALLET_CASH", amount: 50000 },
      refereeReward: { kind: "NONE" },
      qualify: { completionsRequired: 3, withinDays: 30 },
      maxRewardsPerReferrer: null,
      maxRewards: 100,
      startsAt: null,
      endsAt: null,
    },
  },
  {
    name: "referrals.setStatus",
    call: () => api.referrals.setStatus(ID, "ENDED"),
    method: "PATCH",
    path: `${P}/admins/referrals/programs/${ID}/status`,
    data: { status: "ENDED" },
  },
  {
    name: "referrals.stats",
    call: () => api.referrals.stats(ID),
    method: "GET",
    path: `${P}/admins/referrals/programs/${ID}/stats`,
  },
  {
    name: "referrals.list",
    call: () => api.referrals.list({ programId: ID, status: "PENDING", page: 2, limit: 20 }),
    method: "GET",
    path: `${P}/admins/referrals`,
    params: { programId: ID, status: "PENDING", page: "2", limit: "20" },
  },
  {
    name: "referrals.reject",
    call: () => api.referrals.reject(ID, "Same phone"),
    method: "PATCH",
    path: `${P}/admins/referrals/${ID}/reject`,
    data: { reason: "Same phone" },
  },
  // handoffs
  {
    name: "handoffs.list",
    call: () =>
      api.handoffs.list({
        status: "SEARCHING,ACCEPTED",
        flagged: true,
        riderId: ID,
        from: "2026-11-01",
        page: 2,
        review: "",
      }),
    method: "GET",
    path: `${P}/admins/handoffs`,
    params: { status: "SEARCHING,ACCEPTED", flagged: "true", riderId: ID, from: "2026-11-01", page: "2" },
    paged: true,
  },
  { name: "handoffs.summary", call: () => api.handoffs.summary(), method: "GET", path: `${P}/admins/handoffs/summary` },
  { name: "handoffs.get", call: () => api.handoffs.get(ID), method: "GET", path: `${P}/admins/handoffs/${ID}` },
  {
    name: "handoffs.forOrder",
    call: () => api.handoffs.forOrder(ID),
    method: "GET",
    path: `${P}/admins/orders/${ID}/handoffs`,
  },
  {
    name: "handoffs.start",
    call: () => api.handoffs.start({ orderId: ID, reason: api.HandoffReason.BIKE_PROBLEM, note: "chain" }),
    method: "POST",
    path: `${P}/admins/handoffs/start`,
    data: { orderId: ID, reason: "BIKE_PROBLEM", note: "chain" },
  },
  {
    name: "handoffs.startSearch",
    call: () => api.handoffs.startSearch(ID),
    method: "POST",
    path: `${P}/admins/handoffs/${ID}/search`,
    data: {},
  },
  {
    name: "handoffs.assign",
    call: () => api.handoffs.assign(ID, OTHER),
    method: "POST",
    path: `${P}/admins/handoffs/${ID}/assign`,
    data: { riderId: OTHER },
  },
  {
    name: "handoffs.cancel",
    call: () => api.handoffs.cancel(ID, "bike fixed"),
    method: "POST",
    path: `${P}/admins/handoffs/${ID}/cancel`,
    data: { note: "bike fixed" },
  },
  {
    name: "handoffs.dropRider",
    call: () => api.handoffs.dropRider(ID),
    method: "POST",
    path: `${P}/admins/handoffs/${ID}/drop-rider`,
    data: {},
  },
  {
    name: "handoffs.raiseBonus",
    call: () => api.handoffs.raiseBonus(ID, 50000),
    method: "POST",
    path: `${P}/admins/handoffs/${ID}/bonus`,
    data: { amount: 50000 },
  },
  {
    name: "handoffs.review",
    call: () =>
      api.handoffs.review(ID, { decision: api.HandoffReviewDecision.WAIVE, bonus: api.HandoffBonusAction.RELEASE }),
    method: "POST",
    path: `${P}/admins/handoffs/${ID}/review`,
    data: { decision: "WAIVE", bonus: "RELEASE" },
  },
  {
    name: "handoffs.bulkReview",
    call: () => api.handoffs.bulkReview({ ids: [ID, OTHER], decision: api.HandoffReviewDecision.COUNT }),
    method: "POST",
    path: `${P}/admins/handoffs/review/bulk`,
    data: { ids: [ID, OTHER], decision: "COUNT" },
  },
  // alerts
  {
    name: "alerts.list",
    call: () => api.alerts.list({ status: "RESOLVED", type: "HANDOFF_NO_RIDER", mine: true }),
    method: "GET",
    path: `${P}/admins/alerts`,
    params: { status: "RESOLVED", type: "HANDOFF_NO_RIDER", mine: "true" },
    paged: true,
  },
  { name: "alerts.summary", call: () => api.alerts.summary(), method: "GET", path: `${P}/admins/alerts/summary` },
  { name: "alerts.claim", call: () => api.alerts.claim(ID), method: "POST", path: `${P}/admins/alerts/${ID}/claim` },
  {
    name: "alerts.resolve",
    call: () => api.alerts.resolve(ID, "called the rider"),
    method: "POST",
    path: `${P}/admins/alerts/${ID}/resolve`,
    data: { note: "called the rider" },
  },
  {
    name: "alerts.testEmail",
    call: () => api.alerts.testEmail({ countryCode: "NG", stateCode: "EN" }),
    method: "POST",
    path: `${P}/admins/alerts/test-email`,
    data: { countryCode: "NG", stateCode: "EN" },
  },
  // message log
  {
    name: "messages.list",
    call: () =>
      api.messages.list({
        channel: "SMS",
        status: "FAILED",
        recipient: "0803",
        userId: ID,
        dateFrom: "2026-11-01T00:00:00.000Z",
        page: 2,
        limit: 20,
        empty: "",
      }),
    method: "GET",
    path: `${P}/admins/messages`,
    params: {
      channel: "SMS",
      status: "FAILED",
      recipient: "0803",
      userId: ID,
      dateFrom: "2026-11-01T00:00:00.000Z",
      page: "2",
      limit: "20",
    },
    paged: true,
  },
  {
    name: "messages.list",
    call: () => api.messages.list({ channel: "EMAIL", status: "SKIPPED", skipReason: "PAUSED_MARKETING" }),
    method: "GET",
    path: `${P}/admins/messages`,
    params: { channel: "EMAIL", status: "SKIPPED", skipReason: "PAUSED_MARKETING" },
    paged: true,
  },
  {
    name: "messages.summary",
    call: () => api.messages.summary({ dateFrom: "2026-11-01T00:00:00.000Z" }),
    method: "GET",
    path: `${P}/admins/messages/summary`,
    params: { dateFrom: "2026-11-01T00:00:00.000Z" },
  },
  { name: "messages.get", call: () => api.messages.get(ID), method: "GET", path: `${P}/admins/messages/${ID}` },
  // email templates
  {
    name: "emailTemplates.list",
    call: () => api.emailTemplates.list(),
    method: "GET",
    path: `${P}/admins/email-templates`,
  },
  {
    name: "emailTemplates.preview",
    call: () => api.emailTemplates.preview("order-receipt"),
    method: "GET",
    path: `${P}/admins/email-templates/order-receipt/preview`,
  },
  {
    name: "emailTemplates.previewWith",
    call: () => api.emailTemplates.previewWith("order-receipt", { name: "Ada", total: "₦2,500" }),
    method: "POST",
    path: `${P}/admins/email-templates/order-receipt/preview`,
    data: { variables: { name: "Ada", total: "₦2,500" } },
  },
  {
    name: "emailTemplates.sendTests",
    call: () => api.emailTemplates.sendTests(api.ALL_EMAIL_TEMPLATES, ["a@x.com", "b@y.com"]),
    method: "POST",
    path: `${P}/admins/email-templates/test-sends`,
    data: { templateKey: "ALL", recipients: ["a@x.com", "b@y.com"] },
  },
  // email controls
  {
    name: "emailControls.get",
    call: () => api.emailControls.get(),
    method: "GET",
    path: `${P}/admins/email-templates/controls`,
  },
  {
    name: "emailControls.setTemplate",
    call: () => api.emailControls.setTemplate("welcome", { enabled: false, reason: "Copy is being rewritten" }),
    method: "PATCH",
    path: `${P}/admins/email-templates/controls/templates/welcome`,
    data: { enabled: false, reason: "Copy is being rewritten" },
  },
  {
    name: "emailControls.pauseMarketing",
    call: () =>
      api.emailControls.pauseMarketing({
        active: true,
        reason: "SMTP reputation recovery",
        until: "2026-11-21T09:00:00.000Z",
      }),
    method: "PATCH",
    path: `${P}/admins/email-templates/controls/pause-marketing`,
    data: { active: true, reason: "SMTP reputation recovery", until: "2026-11-21T09:00:00.000Z" },
  },
  {
    name: "emailControls.pauseNonEssential",
    call: () => api.emailControls.pauseNonEssential({ active: false, reason: "Provider recovered" }),
    method: "PATCH",
    path: `${P}/admins/email-templates/controls/pause-non-essential`,
    data: { active: false, reason: "Provider recovered" },
  },
  // developers
  {
    name: "developers.list",
    call: () =>
      api.developers.list({ liveStatus: "APPROVED", pricingMode: "bidding", search: "acme", page: 2, limit: 1 }),
    method: "GET",
    path: `${P}/admins/developers`,
    params: { liveStatus: "APPROVED", pricingMode: "bidding", search: "acme", page: "2", limit: "1" },
    paged: true,
  },
  { name: "developers.get", call: () => api.developers.get(ID), method: "GET", path: `${P}/admins/developers/${ID}` },
  {
    name: "developers.pricingStats",
    call: () => api.developers.pricingStats(ID),
    method: "GET",
    path: `${P}/admins/developers/${ID}/pricing-stats`,
  },
  {
    name: "developers.approve",
    call: () => api.developers.approve(ID),
    method: "POST",
    path: `${P}/admins/developers/${ID}/approve`,
  },
  {
    name: "developers.reject",
    call: () => api.developers.reject(ID, "Add your website."),
    method: "POST",
    path: `${P}/admins/developers/${ID}/reject`,
    data: { reason: "Add your website." },
  },
  {
    name: "developers.suspendLive",
    call: () => api.developers.suspendLive(ID, "Chargebacks."),
    method: "POST",
    path: `${P}/admins/developers/${ID}/suspend`,
    data: { reason: "Chargebacks." },
  },
  {
    name: "developers.unsuspendLive",
    call: () => api.developers.unsuspendLive(ID),
    method: "POST",
    path: `${P}/admins/developers/${ID}/unsuspend`,
  },
  {
    name: "developers.suspendTeam",
    call: () => api.developers.suspendTeam(ID, "Fraud review."),
    method: "POST",
    path: `${P}/admins/developers/${ID}/team/suspend`,
    data: { reason: "Fraud review." },
  },
  {
    name: "developers.restoreTeam",
    call: () => api.developers.restoreTeam(ID),
    method: "POST",
    path: `${P}/admins/developers/${ID}/team/restore`,
  },
  {
    name: "developers.revokeKey",
    call: () => api.developers.revokeKey(ID, "key1", "Leaked."),
    method: "POST",
    path: `${P}/admins/developers/${ID}/keys/key1/revoke`,
    data: { reason: "Leaked." },
  },
  {
    name: "developers.monitoring",
    call: () => api.developers.monitoring(),
    method: "GET",
    path: `${P}/admins/developer-monitoring`,
  },
  {
    name: "developers.incidents",
    call: () => api.developers.incidents(),
    method: "GET",
    path: `${P}/admins/developer-incidents`,
  },
  {
    name: "developers.openIncident",
    call: () =>
      api.developers.openIncident({
        title: "Slow orders",
        impact: "major",
        components: ["api"],
        message: "Looking into it.",
      }),
    method: "POST",
    path: `${P}/admins/developer-incidents`,
    data: { title: "Slow orders", impact: "major", components: ["api"], message: "Looking into it." },
  },
  {
    name: "developers.updateIncident",
    call: () => api.developers.updateIncident(ID, { status: "resolved", message: "Back to normal." }),
    method: "POST",
    path: `${P}/admins/developer-incidents/${ID}/updates`,
    data: { status: "resolved", message: "Back to normal." },
  },
  {
    name: "developers.activity",
    call: () => api.developers.activity(ID, { event: "key.", starting_after: "a1", limit: 20 }),
    method: "GET",
    path: `${P}/admins/developers/${ID}/activity`,
    params: { event: "key.", starting_after: "a1", limit: "20" },
  },
  {
    name: "developers.usage",
    call: () => api.developers.usage(ID, true, "7d"),
    method: "GET",
    path: `${P}/admins/developers/${ID}/usage`,
    params: { livemode: "true", period: "7d" },
  },
  {
    name: "developers.requestLogs",
    call: () => api.developers.requestLogs(ID, { status: "failed", livemode: "false", path: "" }),
    method: "GET",
    path: `${P}/admins/developers/${ID}/request-logs`,
    params: { status: "failed", livemode: "false" },
  },
  {
    name: "developers.requestLog",
    call: () => api.developers.requestLog(ID, "log1"),
    method: "GET",
    path: `${P}/admins/developers/${ID}/request-logs/log1`,
  },
  {
    name: "developers.webhookEndpoints",
    call: () => api.developers.webhookEndpoints(ID, { livemode: "true" }),
    method: "GET",
    path: `${P}/admins/developers/${ID}/webhook-endpoints`,
    params: { livemode: "true" },
  },
  {
    name: "developers.webhookDeliveries",
    call: () => api.developers.webhookDeliveries(ID, "we_1", { limit: 10 }),
    method: "GET",
    path: `${P}/admins/developers/${ID}/webhook-endpoints/we_1/deliveries`,
    params: { limit: "10" },
  },
  {
    name: "developers.transactions",
    call: () => api.developers.transactions(ID, { livemode: "true", type: "debit" }),
    method: "GET",
    path: `${P}/admins/developers/${ID}/wallet/transactions`,
    params: { livemode: "true", type: "debit" },
  },
  {
    name: "developers.creditWallet",
    call: () => api.developers.creditWallet(ID, { amount: 250_000, reason: "Rider damaged it.", orderId: "PR-1042" }),
    method: "POST",
    path: `${P}/admins/developers/${ID}/wallet/credit`,
    data: { amount: 250_000, reason: "Rider damaged it.", orderId: "PR-1042" },
  },
];

describe("api namespaces → generated client routes", () => {
  it.each(CASES.map((c) => [c.name, c] as const))("%s", async (_name, c) => {
    const result = await c.call();

    expect(captured).toHaveLength(1);
    const [req] = captured;
    expect(req.method).toBe(c.method);
    expect(req.url).toBe(c.path);
    if (c.params !== undefined) expect(req.params ?? {}).toEqual(c.params);
    else expect(req.params ?? {}).toEqual({});
    if (c.data !== undefined) expect(req.data).toEqual(c.data);
    else expect(req.data).toBeUndefined();
    if (c.paged) expect(result).toEqual({ items: PAGE.results, total: 1, page: 1, limit: 20, totalPages: 1 });
    else expect(result).toEqual(PAGE);
  });

  it("every namespace function has a route case", () => {
    const covered = new Set(CASES.map((c) => c.name));
    const missing: string[] = [];
    for (const [ns, value] of Object.entries(api)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      for (const [fn, member] of Object.entries(value as Record<string, unknown>)) {
        if (typeof member === "function" && !covered.has(`${ns}.${fn}`)) missing.push(`${ns}.${fn}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("route cases only name functions that exist", () => {
    const unknown = CASES.filter((c) => {
      const [ns, fn] = c.name.split(".");
      return typeof (api as unknown as Record<string, Record<string, unknown>>)[ns]?.[fn] !== "function";
    }).map((c) => c.name);
    expect(unknown).toEqual([]);
  });

  it("sends the bearer token from the cookie", async () => {
    let auth: unknown;
    const previous = apiService.instance.defaults.adapter;
    apiService.instance.defaults.adapter = async (config: AxiosRequestConfig) => {
      auth = config.headers?.Authorization;
      return { data: {}, status: 200, statusText: "OK", headers: {}, config: config as never };
    };
    apiService.setSecurityData({ token: "abc" });
    try {
      await api.me.get();
    } finally {
      apiService.setSecurityData(null);
      apiService.instance.defaults.adapter = previous;
    }
    expect(auth).toBe("Bearer abc");
  });
});

describe("envelopes", () => {
  it("toPaged maps the core page and tolerates nothing", () => {
    expect(api.toPaged(PAGE)).toEqual({ items: PAGE.results, total: 1, page: 1, limit: 20, totalPages: 1 });
    expect(api.toPaged(undefined)).toEqual({ items: [], total: 0, page: 1, limit: 20, totalPages: 0 });
  });

  it("params drops empty values and stringifies the rest", () => {
    expect(api.params({ a: 1, b: true, c: "", d: null, e: undefined, f: "x" })).toEqual({ a: "1", b: "true", f: "x" });
    expect(api.params()).toEqual({});
  });

  it("asArray accepts a bare array or a page", () => {
    expect(api.asArray([1, 2])).toEqual([1, 2]);
    expect(api.asArray({ ...PAGE, results: [3] })).toEqual([3]);
    expect(api.asArray(undefined)).toEqual([]);
  });
});
