import { apiService } from "@/services";

/**
 * Typed namespaces over the generated swagger client (`apiService`, regenerated with
 * `yarn generate-types`). Every call here goes through a generated method, so a route the
 * backend renames or removes fails the type-check instead of 404ing in production. The
 * shapes below mirror the NestJS DTOs the pages read; every amount is in kobo.
 */

// ── Envelopes ─────────────────────────────────────────────────────────────────

/** What the core API sends for every list. */
export type CorePage<T> = {
  results: T[];
  totalRecords: number;
  totalPages: number;
  currentPage: number;
  perPageLimit: number;
  nextPage: number | null;
  previousPage: number | null;
};

/** What the tables read. */
export type Paged<T> = { items: T[]; total: number; page: number; limit: number; totalPages: number };

export function toPaged<T>(page: CorePage<T> | undefined | null): Paged<T> {
  return {
    items: page?.results ?? [],
    total: page?.totalRecords ?? 0,
    page: page?.currentPage ?? 1,
    limit: page?.perPageLimit ?? 20,
    totalPages: page?.totalPages ?? 0,
  };
}

export type Query = Record<string, string | number | boolean | undefined | null>;

/**
 * Query params as the generated client wants them: empty values dropped, everything a string.
 * The generated param types are narrower than `Query` (and a few list endpoints do not declare
 * page/limit in Swagger yet), so the result is cast to whatever the method expects.
 */
export function params<T>(query?: Query): T {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    out[key] = String(value);
  }
  return out as unknown as T;
}

/** Narrow a generated response to the shape the pages read. */
/** Through the generated client's request, with the bearer token, for routes whose method has no query slot. */
function get<T>(path: string, query?: Record<string, unknown>) {
  return apiService.request({
    path: `/api/v1${path}`,
    method: "GET",
    query,
    secure: true,
    format: "json",
  }) as unknown as Promise<T>;
}

function as<T>(promise: Promise<unknown>): Promise<T> {
  return promise as Promise<T>;
}
async function page<T>(promise: Promise<unknown>): Promise<Paged<T>> {
  return toPaged((await promise) as CorePage<T>);
}

// ── Entities ──────────────────────────────────────────────────────────────────

export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "BANNED";
export type KycStatus = "APPROVE" | "DISAPPROVE" | "SUSPENDED" | "SUBMITTED" | "PENDING";
export type OrderStatus = "INITIATED" | "ACCEPTED" | "ON_GOING" | "COMPLETED" | "CANCELLED";
export type OrderType = "SINGLE" | "BATCH" | "BULK";
export type VehicleStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";
export type TransactionStatus = "PROCESSING" | "FAILED" | "SUCCESS" | "CANCELLED";
export type TransactionType = "CREDIT" | "DEBIT";
export type TransactionCategory = "FEE" | "DEPOSIT" | "WITHDRAWAL" | "REVERSAL" | "CHARGE";

export type User = {
  _id: string;
  firstname?: string;
  lastname?: string;
  middlename?: string;
  email?: string;
  phone?: string;
  photo?: string;
  gender?: string;
  status: UserStatus;
  roles: string[];
  isRider?: boolean;
  isOnline?: boolean;
  phoneVerified?: boolean;
  emailVerified?: boolean;
  bvnVerified?: boolean;
  nin?: string;
  driversLicenseVerified?: KycStatus;
  /** When the licence became APPROVE; only set while it is approved. */
  driversLicenseVerifiedAt?: string;
  /** APPROVAL (stamped live), AUDIT_LOG (backfilled from the audit trail) or ESTIMATED (an upper bound). */
  driversLicenseVerifiedAtSource?: "APPROVAL" | "AUDIT_LOG" | "ESTIMATED";
  driversLicense?: Record<string, unknown> | null;
  dispatchPaused?: boolean;
  dispatchPausedAt?: string;
  dispatchPausedReason?: string;
  /** Withdrawals paused on this account by an admin (riders mostly); `active` false or absent means none. */
  withdrawalRestriction?: WithdrawalRestrictionView | null;
  businessId?: string;
  country?: string;
  state?: string;
  addresses?: unknown[];
  lastLoginDate?: string;
  createdAt: string;
  updatedAt?: string;
  adminPreferences?: AdminPreferences;
  /** Rider list only (leaderboard rollups). */
  completedDeliveries?: number;
  totalEarned?: number;
  /** Rider list only (leaderboard rollup); null before any review. The shape is the core's RatingSummaryDto without the distribution. */
  rating?: Pick<import("@/services").RatingSummaryDto, "average" | "count"> | null;
  /** Set by the core's read pipelines when the account was erased and a tombstone stands in for it. */
  isErased?: boolean;
  [key: string]: unknown;
};

export type WithdrawalRestrictionReason = "KYC_REVIEW" | "DISPUTE" | "UNDER_INVESTIGATION" | "OTHER";

/** GET admins/users/:id and the user overview: the restriction as the admin sees it (the rider never sees the admin ids). */
export type WithdrawalRestrictionView = {
  active: boolean;
  reason?: WithdrawalRestrictionReason | null;
  /** The rider-facing sentence for the reason. */
  message?: string | null;
  note?: string | null;
  restrictedAt?: string | null;
  restrictedBy?: string | null;
  liftedAt?: string | null;
  liftedBy?: string | null;
};

export type WithdrawalRestrictionInput = { restricted: boolean; reason?: WithdrawalRestrictionReason; note?: string };

export type AdminPreferences = { theme?: "light" | "dark" | "system"; font?: string; seen?: Record<string, string> };

export type Wallet = {
  _id: string;
  entityId: string;
  entityType: "USER" | "BUSINESS" | "TEAM";
  balance: number;
  currency: string;
  status?: string;
  settlement?: {
    bankName?: string;
    bankCode?: string;
    accountName?: string;
    accountNumber?: string;
    isVerified?: boolean;
  } | null;
  createdAt?: string;
  [key: string]: unknown;
};

export type OrderLocation = {
  _id: string;
  address?: string;
  status?: string;
  type?: string;
  recipientName?: string;
  recipientPhone?: string;
  coordinates?: { lat?: number; lng?: number } | number[];
  [key: string]: unknown;
};

export type Order = {
  _id: string;
  orderNumber?: string;
  status: OrderStatus;
  type: OrderType;
  userId?: string | User;
  riderId?: string | User | null;
  totalAmountPayable?: number;
  negotiatedAmount?: number;
  serviceCharge?: number;
  discount?: number;
  paymentStatus?: string;
  paymentMethod?: string;
  isScheduled?: boolean;
  scheduledFor?: string;
  /** Set once the dispatcher has rung riders for a scheduled order; unset = still waiting for its time. */
  scheduleDispatchedAt?: string;
  scheduleLastRungAt?: string;
  scheduleRingCount?: number;
  pickup?: OrderLocation;
  locations?: OrderLocation[];
  acceptedAt?: string;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  createdAt: string;
  updatedAt?: string;
  [key: string]: unknown;
};

export type Transaction = {
  _id: string;
  entityId: string;
  entityType?: string;
  amount: number;
  charge?: number;
  type: TransactionType;
  status: TransactionStatus;
  category: TransactionCategory;
  purpose: string;
  reference?: string;
  description?: string;
  provider?: string;
  balanceBefore?: number;
  balanceAfter?: number;
  metadata?: Record<string, unknown>;
  createdAt: string;
  /** Admin list and detail: who the wallet belongs to, resolved by the API. */
  owner?: TransactionOwner;
  /** Admin list and detail: the rider behind a business rider earning (rows with metadata.riderId). */
  rider?: TransactionOwner;
  [key: string]: unknown;
};

export type TransactionOwnerKind = "CUSTOMER" | "RIDER" | "BUSINESS" | "PLATFORM" | "TEAM";

/** Mirrors TransactionOwnerDto; `kind` as a string union so pages can compare it to literals. */
export type TransactionOwner = {
  kind: TransactionOwnerKind;
  id: string;
  name: string;
  phone?: string;
  email?: string;
  photo?: string;
  status?: string;
  isOnline?: boolean;
  missing?: boolean;
};

export type Vehicle = {
  _id: string;
  name?: string;
  make?: string;
  model?: string;
  plateNumber?: string;
  color?: string;
  year?: string | number;
  type?: string;
  status: VehicleStatus;
  userId?: string | User | null;
  businessId?: string;
  images?: string[];
  verifiedAt?: string;
  statusComment?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt?: string;
  [key: string]: unknown;
};

export type Business = {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  logo?: string;
  businessHandle?: string;
  isActive?: boolean;
  type?: string;
  businessType?: string;
  userId?: string;
  createdAt: string;
  [key: string]: unknown;
};

export type Broadcast = {
  _id: string;
  audience: "CUSTOMERS" | "RIDERS" | "BUSINESSES" | "USERS";
  channels: ("PUSH" | "EMAIL")[];
  subject: string;
  message: string;
  status: string;
  filters?: Record<string, unknown>;
  recipients: number;
  sent?: number;
  failed?: number;
  createdBy?: string | User;
  createdAt: string;
  completedAt?: string;
  [key: string]: unknown;
};

export type NotificationRow = {
  _id: string;
  entityId?: string | User;
  type: string;
  status: string;
  category?: string;
  subject?: string;
  message?: string;
  broadcastId?: string;
  createdAt: string;
  [key: string]: unknown;
};

// ── Stats ─────────────────────────────────────────────────────────────────────

export type OrderWindow = {
  orders: number;
  completed: number;
  cancelled: number;
  ongoing: number;
  volume: number;
  riderFees: number;
  serviceCharge: number;
  discounts: number;
  completedVolume: number;
  averageOrderValue: number;
  completionRate: number;
  cancellationRate: number;
  customers: number;
  riders: number;
  byStatus: Record<string, number>;
  byType: Record<string, number>;
  byPaymentStatus: Record<string, number>;
};

export type StatsRange = { from: string; to: string };

export type Overview = {
  range: StatsRange;
  current: OrderWindow;
  previous: OrderWindow;
  users: Record<string, number>;
  vehicles: Record<string, number>;
  wallets: Record<string, number>;
  transactions: Record<string, number>;
  live: {
    awaitingRider: number;
    awaitingRiderStale: number;
    accepted: number;
    ongoing: number;
    completedToday: number;
    cancelledToday: number;
    placedToday: number;
    ridersOnline: number;
    /** Prepaid bookings waiting for their time */
    scheduled?: number;
  };
};

/** GET admins/stats/test-orders: the overview's order window and board counts, Developer API test orders only. */
export type TestOrdersOverview = Pick<Overview, "range" | "current" | "previous" | "live">;

export type SeriesPoint = {
  bucket: string;
  orders: number;
  completed: number;
  cancelled: number;
  volume: number;
  serviceCharge: number;
  riderFees: number;
  single: number;
  batch: number;
  bulk: number;
  newCustomers: number;
  newRiders: number;
  moneyIn: number;
  moneyOut: number;
};

export type Series = { range: StatsRange; bucket: "day" | "week" | "month"; points: SeriesPoint[] };

export type TopRider = {
  riderId: string;
  rider?: Pick<
    User,
    "_id" | "firstname" | "lastname" | "phone" | "photo" | "isOnline" | "status" | "driversLicenseVerified"
  >;
  deliveries: number;
  cancelled: number;
  riderFees: number;
  volume: number;
  rating: number | null;
  reviews: number;
};

export type PeakHours = { range: StatsRange; cells: { day: number; hour: number; count: number; volume: number }[] };

export type Attention = {
  licencesAwaitingReview: number;
  vehiclesPendingVerification: number;
  ordersAwaitingRider: number;
  ordersAwaitingRiderStale: number;
  withdrawalsProcessing: number;
  withdrawalsProcessingAmount: number;
  failedTransactions24h: number;
  failedNotifications24h: number;
  suspendedRiders: number;
  ridersPausedFromDispatch: number;
  issuesOpen?: number;
  issuesUnassigned?: number;
};

export type UserOverview = {
  range: StatsRange;
  user: User;
  wallet: Wallet | null;
  asCustomer: { current: OrderWindow; previous: OrderWindow; lifetime: OrderWindow };
  asRider: { current: OrderWindow; previous: OrderWindow; lifetime: OrderWindow };
  transactions: Record<string, { amount: number; count: number }>;
  reviews: { average: number | null; count: number; distribution: number[] };
  vehicles: Vehicle[];
  business: Business | null;
  withdrawalRestriction?: WithdrawalRestrictionView | null;
};

export type CustomerWindow = {
  newCustomers: number;
  active: number;
  returning: number;
  firstTimers: number;
  signedIn: number;
  orders: number;
  completed: number;
  cancelled: number;
  cancelledByCustomer: number;
  spent: number;
  ordersPerActive: number;
  spendPerActive: number;
};

export type CustomerLeader = {
  userId: string;
  user: Pick<User, "_id" | "firstname" | "lastname" | "phone" | "email" | "photo" | "status" | "phoneVerified">;
  orders: number;
  completed: number;
  cancelled: number;
  cancelledByCustomer: number;
  spent: number;
  lastOrderAt: string;
};

export type CustomersOverview = {
  range: StatsRange;
  bucket: "day" | "week" | "month";
  current: CustomerWindow;
  previous: CustomerWindow;
  base: { total: number; byStatus: Record<string, number>; phoneVerified: number; everOrdered: number };
  frequency: { one: number; twoToThree: number; fourToNine: number; tenPlus: number };
  series: { bucket: string; newCustomers: number; activeCustomers: number; orders: number; cancelled: number }[];
  topSpenders: CustomerLeader[];
  mostOrders: CustomerLeader[];
  mostCancelled: CustomerLeader[];
};

export type CustomerRow = User & {
  /** Sum of the customer's wallets, kobo. */
  walletBalance: number;
  walletCurrency?: string;
  orders: number;
  completedOrders: number;
  cancelledOrders: number;
  spent: number;
  lastOrderAt?: string;
};

export type BusinessRow = Business & {
  owner?: Pick<User, "_id" | "firstname" | "lastname" | "email" | "phone" | "status" | "photo">;
  walletBalance: number;
  ridersCount: number;
  vehiclesCount: number;
  orders: number;
  completedOrders: number;
  volume: number;
};

export type RangeQuery = { from?: string; to?: string; all?: boolean };

/** What the platform keeps from trips: rider commission plus customer service charge. */
export type ChargeWindow = {
  riderCommission: number;
  riderCommissionCount: number;
  serviceCharge: number;
  serviceChargeCount: number;
  total: number;
  trips: number;
  tripsCharged: number;
  ridersCharged: number;
  averageCommission: number;
};

export type Charges = { range: StatsRange; current: ChargeWindow; previous: ChargeWindow };

export type RiderChargeRow = {
  entityId: string;
  entityType: "USER" | "BUSINESS";
  rider?: Pick<User, "_id" | "firstname" | "lastname" | "phone" | "photo" | "isOnline" | "status">;
  business?: { _id: string; name: string; phone?: string; logo?: string };
  trips: number;
  earned: number;
  charges: number;
  lastAt: string;
};

/**
 * What Paystack takes (GET /admins/stats/provider-fees), per money flow, with the window before
 * for comparison and a trend. `effectiveRate` is a percent: 1.5 means 1.5% of the gross.
 */
export type {
  ProviderFeesResponseDto as ProviderFees,
  ProviderFeeFlowDto as ProviderFeeFlowTotals,
  ProviderFeeSeriesPointDto as ProviderFeePoint,
  ProviderFeeTotalsDto as ProviderFeeTotals,
} from "@/services";

export type ProviderFeeFlowKey =
  "WALLET_DEPOSIT" | "ORDER_CARD_PAYMENT" | "WEB_ORDER_PAYMENT" | "WITHDRAWAL" | "PLATFORM_PAYOUT" | "REFUND";

/** One Paystack fee row (GET /admins/stats/provider-fees/rows), with whose money it was. */
export type ProviderFeeRow = Omit<import("@/services").ProviderFeeRowDto, "owner" | "flow"> & {
  flow: ProviderFeeFlowKey;
  owner: TransactionOwner | null;
  [key: string]: unknown;
};

export const stats = {
  overview: (range: RangeQuery) => as<Overview>(apiService.overview(params(range))),
  /** `livemode: "false"` charts Developer API test orders only (order counts and amounts). */
  series: (range: RangeQuery & { bucket?: string; riderId?: string; userId?: string; livemode?: "false" }) =>
    as<Series>(apiService.series(params(range))),
  testOrders: (range: RangeQuery) => as<TestOrdersOverview>(apiService.testOrders(params(range))),
  topRiders: (range: RangeQuery & { limit?: number }) => as<TopRider[]>(apiService.topRiders(params(range))),
  peakHours: (range: RangeQuery) => as<PeakHours>(apiService.peakHours(params(range))),
  attention: () => as<Attention>(apiService.attention()),
  charges: (range: RangeQuery) => as<Charges>(apiService.charges(params(range))),
  chargesByRider: (query: Query) => page<RiderChargeRow>(apiService.chargesByRider(params(query))),
  customers: (query: Query) => page<CustomerRow>(apiService.customers(params(query))),
  customersOverview: (range: RangeQuery & { bucket?: string }) =>
    get<CustomersOverview>("/admins/stats/customers/overview", range),
  businesses: (query: Query) => page<BusinessRow>(apiService.businesses(params(query))),
  userOverview: (userId: string, range: RangeQuery) =>
    as<UserOverview>(apiService.userOverview(params({ ...range, userId }))),
  providerFees: (range: RangeQuery & { bucket?: string }) => apiService.providerFees(params(range)),
  providerFeeRows: (query: Query) => page<ProviderFeeRow>(apiService.providerFeeRows(params(query))),
};

// ── Auth ──────────────────────────────────────────────────────────────────────

/**
 * What sign-in, the MFA challenge and refresh return: tokens, or `mfaRequired` with the
 * single-use mfaToken for the challenge. Typed straight off the generated client.
 */
export type LoginResult = import("@/services").AdminLoginResponseDto;
export type MfaChallengeInput = import("@/services").MfaChallengeRequestDto;
export type {
  AdminSessionResponseDto as AdminSession,
  MfaStatusResponseDto as MfaStatus,
  MfaSetupResponseDto as MfaSetup,
  MfaEnabledResponseDto as MfaEnabled,
  RecoveryCodesResponseDto as RecoveryCodes,
  SecurityConfirmResponseDto as SecurityConfirmResult,
  SecurityConfirmAction,
  LockoutStatusResponseDto as LockoutStatus,
  UnlockLoginResponseDto as UnlockResult,
} from "@/services";

export const auth = {
  /** Any platform staff role signs in; the backend decides what the role can do. */
  login: (body: { identifier: string; password: string }) => apiService.loginAdmins(body),
  /** Step two of sign-in: an authenticator code or a recovery code against the mfaToken. */
  mfaChallenge: (body: MfaChallengeInput) => apiService.adminMfaChallenge(body),
  /** Rotates the session: the old refresh token stops working the moment this succeeds. */
  refresh: (refreshToken: string) => apiService.adminRefreshSession({ refreshToken }),
  logout: () => apiService.adminLogout(),
  sessions: () => apiService.adminListSessions(),
  revokeSession: (sessionId: string) => apiService.adminRevokeSession(sessionId),
  revokeOtherSessions: () => apiService.adminRevokeOtherSessions(),
  mfaStatus: () => apiService.adminMfaStatus(),
  /** Starts (or restarts) authenticator setup: the secret and otpauth URI to show once. */
  mfaSetup: () => apiService.adminMfaTotpSetup(),
  /** Confirms the first code; returns the ten recovery codes, shown once. */
  mfaVerify: (code: string) => apiService.adminMfaTotpVerify({ code }),
  mfaDisable: (code: string) => apiService.adminMfaTotpDisable({ code }),
  regenerateRecoveryCodes: (code: string) => apiService.adminMfaRegenerateRecoveryCodes({ code }),
  /** Acts on a signed link from a security email (new device, sign out this device). Works once. */
  securityConfirm: (token: string) => apiService.adminSecurityConfirm({ token }),
};

/** Sign-in lockouts (tag admins/security): look one up by email, clear it (super admin). */
export const security = {
  lockout: (email: string) => apiService.adminLockoutStatus(params({ email })),
  unlock: (email: string) => apiService.adminUnlockLogin({ email }),
};

// ── Team (admins/staff, admins/staff-invitations, staff-invitations) ──────────

/**
 * The admin console team: members and their access, and invitations. Reads are open to the team
 * page (PlatformGrowthRoles); changes to the admin tier. Changing roles and removing someone are
 * step-up protected (428 then X-MFA-Code, handled by the StepUpDialog); resetting an authenticator
 * is for super admins.
 */
export type {
  StaffActivityDto as StaffActivity,
  StaffInvitationDto as StaffInvitation,
  StaffInvitationPreviewDto as StaffInvitationPreview,
  StaffInvitationSkippedDto as StaffInvitationSkipped,
  StaffMemberDetailDto as StaffMemberDetail,
  StaffMemberDto as StaffMember,
  StaffRoleDto as StaffRole,
  StaffRolesResponseDto as StaffRoles,
  StaffSummaryDto as StaffSummary,
} from "@/services";
export type StaffInvitationFilter = NonNullable<import("@/services").AdminListStaffInvitationsParams["status"]>;
export type AcceptStaffInvitationInput = Omit<import("@/services").AcceptStaffInvitationRequestDto, "token">;

type StaffRoleList = readonly string[];
const staffRoles = (roles: StaffRoleList) => [...roles] as import("@/services").StaffRoles[];

export const staff = {
  roles: () => apiService.adminStaffRoles(),
  summary: () => apiService.adminStaffSummary(),
  list: (query: Query) => page<import("@/services").StaffMemberDto>(apiService.adminListStaff(params(query))),
  get: (userId: string) => apiService.adminGetStaffMember(userId),
  activity: (userId: string) => apiService.adminStaffActivity(userId),
  updateRoles: (userId: string, roles: StaffRoleList) =>
    apiService.adminUpdateStaffRoles(userId, { roles: staffRoles(roles) }),
  setStatus: (userId: string, status: "ACTIVE" | "SUSPENDED") =>
    apiService.adminUpdateStaffStatus(userId, {
      status: status as import("@/services").UpdateStaffStatusRequestDto["status"],
    }),
  signOut: (userId: string) => apiService.adminSignOutStaff(userId),
  resetMfa: (userId: string) => apiService.adminResetStaffMfa(userId),
  remove: (userId: string) => apiService.adminRemoveStaff(userId),
};

export const staffInvitations = {
  list: (query: { status?: StaffInvitationFilter; search?: string } = {}) =>
    apiService.adminListStaffInvitations(params(query)),
  /** Every address gets the same roles; ones that can't be invited come back in `skipped`. */
  create: (body: { emails: string[]; roles: StaffRoleList; message?: string }) =>
    apiService.adminCreateStaffInvitations({ ...body, roles: staffRoles(body.roles) }),
  update: (invitationId: string, body: { roles?: StaffRoleList; message?: string }) =>
    apiService.adminUpdateStaffInvitation(invitationId, {
      ...body,
      roles: body.roles ? staffRoles(body.roles) : undefined,
    }),
  resend: (invitationId: string) => apiService.adminResendStaffInvitation(invitationId),
  revoke: (invitationId: string) => apiService.adminRevokeStaffInvitation(invitationId),
  /** The invite page (no session): the token from the emailed link. */
  preview: (token: string) => apiService.previewStaffInvitation({ token }),
  accept: (token: string, body: AcceptStaffInvitationInput = {}) =>
    apiService.acceptStaffInvitation({ ...body, token }),
  decline: (token: string, reason?: string) => apiService.declineStaffInvitation({ token, reason }),
};

// ── Me ────────────────────────────────────────────────────────────────────────

export const me = {
  get: () => as<User>(apiService.adminGetMyProfile()),
  changePassword: (body: { oldPassword: string; newPassword: string; confirmPassword: string }) =>
    as<unknown>(apiService.adminChangeMyPassword(body)),
  updatePhoto: (body: { photo: string }) => as<User>(apiService.adminUpdateMyPhoto(body)),
  preferences: () => as<AdminPreferences>(apiService.getAdminPreferences()),
  updatePreferences: (body: AdminPreferences) => as<AdminPreferences>(apiService.updateAdminPreferences(body)),
  /** Own name, email and phone, with any email or phone change waiting for its code. */
  profile: () => as<AdminOwnProfile>(apiService.adminGetOwnProfile()),
  updateName: (body: { firstname: string; lastname: string }) =>
    as<AdminOwnProfile>(apiService.adminUpdateOwnName(body)),
  /** Email and phone change in two steps: the current password sends a code to the new one, the code finishes it. */
  startContactChange: (kind: ContactKind, body: { value: string; password: string }) =>
    as<ContactChangeStarted>(
      kind === "email"
        ? apiService.adminStartEmailChange({ email: body.value, password: body.password })
        : apiService.adminStartPhoneChange({ phone: body.value, password: body.password }),
    ),
  confirmContactChange: (kind: ContactKind, code: string) =>
    as<AdminOwnProfile>(
      kind === "email" ? apiService.adminConfirmEmailChange({ code }) : apiService.adminConfirmPhoneChange({ code }),
    ),
  cancelContactChange: (kind: ContactKind) =>
    as<AdminOwnProfile>(kind === "email" ? apiService.adminCancelEmailChange() : apiService.adminCancelPhoneChange()),
};

export type ContactKind = "email" | "phone";
export type AdminOwnProfile = {
  firstname: string;
  lastname: string;
  email: string | null;
  phone: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  pendingEmail: string | null;
  pendingPhone: string | null;
};
export type ContactChangeStarted = {
  message: string;
  pending: string;
  codeLength: number;
  expiresInS: number;
  resendAfterS: number;
};

// ── Users (customers, couriers, staff) ────────────────────────────────────────

export const users = {
  list: (query: Query) => page<User>(apiService.getUsers(params(query))),
  get: (userId: string) => as<User>(apiService.getUser(userId)),
  wallets: (userId: string) => as<Wallet[] | CorePage<Wallet>>(apiService.adminGetUserWallets(userId)),
  create: (body: Record<string, unknown>) => as<User>(apiService.adminCreateUser(body as never)),
  updateStatus: (userId: string, body: { status: UserStatus; reason?: string }) =>
    as<User>(apiService.updateUserStatus(userId, body as never)),
  adjustWallet: (userId: string, body: { amount: number; type: TransactionType; reason: string }) =>
    as<unknown>(apiService.adjustUserWallet(userId, body as never)),
  refund: (userId: string, body: { orderId: string; amount?: number; reason: string }) =>
    as<unknown>(apiService.refundCustomerOrder(userId, body)),
  /** Paid, non-storefront orders with what has already gone back and what an admin may still refund. */
  refundableOrders: (userId: string, search?: string) =>
    as<RefundableOrder[]>(apiService.refundableOrders(params({ userId, limit: 50, search }))),
  updatePhone: (userId: string, body: { phone: string; reason?: string }) =>
    as<User>(apiService.updateUserPhone(userId, body)),
  setDispatch: (userId: string, body: { paused: boolean; reason?: string }) =>
    as<User>(apiService.setDispatchPaused(userId, body)),
  /** Clear the profile photo so the app asks for a new one (e.g. the orange failed-upload placeholder). */
  removePhoto: (userId: string) => as<User>(apiService.adminRemoveUserPhoto(userId)),
  licenceVerify: (userId: string, body: Record<string, unknown>) =>
    as<User>(apiService.adminVerifyDriversLicense(userId, body as never)),
  /** The approve route takes no body; the licence on file is what gets approved. */
  licenceApprove: (userId: string) => as<User>(apiService.approveDriversLicenseSubmission(userId)),
  licenceUpdate: (userId: string, body: Record<string, unknown>) =>
    as<User>(apiService.updateDriversLicense(userId, body as never)),
  settlementAccount: (userId: string, walletId: string, body: Record<string, unknown>) =>
    as<Wallet>(apiService.adminUpdateSettlementAccount(userId, walletId, body as never)),
  /** Pause (reason required) or lift wallet withdrawals; the note is shown to the rider. */
  setWithdrawalRestriction: (userId: string, body: WithdrawalRestrictionInput) =>
    as<User>(apiService.adminSetWithdrawalRestriction(userId, body as never)),
  /** What stands in the way of erasing this account (open orders, a balance, a business they own). */
  erasureBlockers: (userId: string) => apiService.adminErasureBlockers(userId),
  /** Super admin, step-up protected (428 then X-MFA-Code). Irreversible: the row goes, a tombstone stays. */
  erase: (userId: string, body: EraseUserInput) => apiService.adminEraseUser(userId, body),
};

export type EraseUserInput = import("@/services").EraseUserRequestDto;
export type {
  ErasureBlockerDto as ErasureBlocker,
  ErasureBlockersResponseDto as ErasureBlockers,
  EraseUserResponseDto as EraseUserResult,
} from "@/services";

export type RefundableOrder = {
  _id: string;
  orderNumber: string;
  status: OrderStatus;
  type: OrderType;
  totalAmountPayable?: number;
  currency: string;
  createdAt: string;
  paidDate?: string;
  refunded: number;
  refundable: number;
};

// ── Orders ────────────────────────────────────────────────────────────────────

export const orders = {
  list: (query: Query) => page<Order>(apiService.getOrders(params(query))),
  get: (orderId: string) => as<Order>(apiService.getOrder(orderId)),
  offers: (orderId: string) => as<Record<string, unknown>>(apiService.getOrderOffers(orderId)),
  /** Every rider who held the order, oldest first, with each release and where the current rider is. */
  riderHistory: (orderId: string) => apiService.adminOrderRiderHistory(orderId),
  /** The rider and customer chat, read-only for staff: the newest 1,000 messages ascending, plus the thread state. */
  messages: (orderId: string) => apiService.adminListOrderMessages(orderId),
  cancel: (orderId: string, body: { reason: string }) => as<Order>(apiService.adminCancelOrder(orderId, body)),
  /** Re-broadcast an order still waiting for a rider (scheduled ones must be paid and inside their lead). */
  ringRiders: (orderId: string) => as<{ riders: number; order: Order }>(apiService.ringRiders(orderId)),
  updateStatus: (orderId: string, body: { status: OrderStatus }) =>
    as<Order>(apiService.updateOrderStatus(orderId, body as never)),
};

// ── Order chat (admins/orders/:orderId/messages) ─────────────────────────────────
/** Rider and customer messages on a customer-app order. Typed off the generated contract. */
export type {
  AdminChatParticipantDto as ChatParticipant,
  AdminOrderChatResponseDto as OrderChat,
  AdminOrderChatThreadDto as OrderChatThread,
  OrderMessageDto as OrderMessage,
} from "@/services";
export { ChatClosedReason, ChatParticipantRole, ChatSenderRole, ChatSystemKey, OrderMessageKind } from "@/services";

// ── Transactions ──────────────────────────────────────────────────────────────

export const transactions = {
  list: (query: Query) => page<Transaction>(apiService.adminGetTransactions(params(query))),
  get: (transactionId: string) => as<Transaction>(apiService.getTransaction(transactionId)),
  summary: (query?: Query) => as<Record<string, unknown>>(apiService.getTransactionSummary(params(query))),
  externalPayments: (query?: Query) => as<Record<string, unknown>>(apiService.getExternalPaymentMetrics(params(query))),
};

// ── Reviews ───────────────────────────────────────────────────────────────────

/**
 * A customer's rating of a rider for one order. The list endpoint returns ids
 * only; the customer and the order are resolved per row on the client.
 */
export type ReviewCustomer = Pick<User, "_id" | "firstname" | "lastname" | "phone" | "photo">;
export type ReviewOrder = Pick<
  Order,
  "_id" | "orderNumber" | "status" | "type" | "totalAmountPayable" | "completedAt" | "createdAt"
>;

/** With `expand=1` the customer and order come populated; otherwise they are ids. */
export type Review = {
  _id: string;
  userId: string | ReviewCustomer;
  riderId: string;
  orderId: string | ReviewOrder;
  rating: number;
  comment?: string;
  createdAt: string;
  updatedAt?: string;
};

export const reviews = {
  /** GET /reviews accepts riderId, page, limit and order (platform admin only). */
  list: (query: Query) => page<Review>(apiService.getReviews(params(query))),
};

// ── Vehicles ──────────────────────────────────────────────────────────────────

export const vehicles = {
  list: (query: Query) => page<Vehicle>(apiService.getVehicles(params(query))),
  get: (vehicleId: string) => as<Vehicle>(apiService.adminGetVehicle(vehicleId)),
  create: (userId: string, body: Record<string, unknown>) =>
    as<Vehicle>(apiService.adminUpdateUserVehicle(userId, body as never)),
  verify: (vehicleId: string, userId: string) => as<Vehicle>(apiService.verifyVehicle(vehicleId, userId)),
  reject: (vehicleId: string, userId: string, body: { reason: string }) =>
    as<Vehicle>(apiService.rejectVehicle(vehicleId, userId, body)),
  suspend: (vehicleId: string, userId: string, body: { reason: string }) =>
    as<Vehicle>(apiService.suspendVehicle(vehicleId, userId, body)),
  remove: (vehicleId: string) => as<unknown>(apiService.deleteVehicle(vehicleId)),
};

// ── Businesses ────────────────────────────────────────────────────────────────

export const businesses = {
  get: (businessId: string) => as<Business>(apiService.getBusiness(businessId)),
  orders: (businessId: string, query: Query) =>
    page<Order>(apiService.getBusinessOrders(params({ ...query, businessId }))),
  users: (businessId: string, query: Query) =>
    page<User>(apiService.getBusinessUsers(params({ ...query, businessId }))),
  vehicles: (businessId: string, query: Query) =>
    page<Vehicle>(apiService.getBusinessVehicles(params({ ...query, businessId }))),
  transactions: (businessId: string, query: Query) =>
    page<Transaction>(apiService.getBusinessTransactions(params({ ...query, businessId }))),
  wallets: (businessId: string) => as<Wallet[] | CorePage<Wallet>>(apiService.getBusinessWallets(businessId)),
  orderStatistics: (businessId: string, query?: Query) =>
    as<Record<string, unknown>>(apiService.getBusinessOrderStatistics(params({ ...query, businessId }))),
  suspendUser: (businessId: string, userId: string) => as<User>(apiService.suspendBusinessUser(businessId, userId)),
  unsuspendUser: (businessId: string, userId: string) => as<User>(apiService.unsuspendBusinessUser(businessId, userId)),
  removeUser: (businessId: string, userId: string) =>
    as<unknown>(apiService.removeUserFromBusiness(businessId, userId)),
  updatePreferences: (businessId: string, body: Record<string, unknown>) =>
    as<Business>(apiService.updateBusinessPreferences(businessId, body as never)),
};

// ── Platform finance ──────────────────────────────────────────────────────────

export type FinanceStatus = {
  balance: number;
  currency: string;
  hasPin: boolean;
  hasBank: boolean;
  settlement: { bankName?: string; accountName?: string; accountNumberMasked?: string; isVerified?: boolean } | null;
};

export const finance = {
  platformWallet: () => as<Wallet>(apiService.getPlatformWallet()),
  status: () => as<FinanceStatus>(apiService.getFinanceStatus()),
  banks: () =>
    as<{ name: string; code: string }[] | { data?: { name: string; code: string }[] }>(apiService.getPlatformBanks()),
  updateSettlement: (body: { accountNumber: string; bankCode: string }) =>
    as<unknown>(apiService.updateSettlement(body)),
  setPin: (body: { pin: string }) => as<unknown>(apiService.setPin(body)),
  payout: (body: { amount: number; pin: string; reason?: string }) => as<unknown>(apiService.initiatePayout(body)),
  transfer: (body: { userId: string; amount: number; pin: string; reason: string }) =>
    as<unknown>(apiService.transferToUser(body)),
};

// ── Messaging ─────────────────────────────────────────────────────────────────

export type BroadcastFilters = {
  status?: UserStatus[];
  onlineOnly?: boolean;
  licenceApprovedOnly?: boolean;
  country?: string;
};
export type BroadcastInput = {
  audience: Broadcast["audience"];
  userIds?: string[];
  filters?: BroadcastFilters;
  channels: ("PUSH" | "EMAIL")[];
  subject: string;
  message: string;
};

export const messaging = {
  estimate: (body: Pick<BroadcastInput, "audience" | "userIds" | "filters">) =>
    as<{ recipients: number; withPush: number; withEmail: number }>(apiService.estimateBroadcast(body as never)),
  send: (body: BroadcastInput) => as<Broadcast>(apiService.createBroadcast(body as never)),
  broadcasts: (query: Query) => page<Broadcast>(apiService.listBroadcasts(params(query))),
  broadcast: (broadcastId: string) => as<Broadcast>(apiService.getBroadcast(broadcastId)),
  log: (query: Query) => page<NotificationRow>(apiService.log(params(query))),
};

// ── Admin: team, logs, settings ───────────────────────────────────────────────

export type Team = {
  _id: string;
  name?: string;
  entityType?: string;
  entityId?: string;
  createdAt: string;
  [key: string]: unknown;
};

export const admin = {
  teams: (query: Query) => page<Team>(apiService.adminListTeams(params(query))),
  createTeam: (body: Record<string, unknown>) => as<Team>(apiService.adminCreateTeam(body as never)),
  auditLogs: (query: Query) => page<Record<string, unknown>>(apiService.findAll(params(query))),
  dataLogs: (query: Query) => page<Record<string, unknown>>(apiService.getLogs(params(query))),
  reviews: (query: Query) => page<Record<string, unknown>>(apiService.getReviews(params(query))),
};

export type Country = {
  _id: string;
  name: string;
  code?: string;
  currency?: string;
  isActive?: boolean;
  [key: string]: unknown;
};
export type CountryState = {
  _id: string;
  name: string;
  countryId?: string;
  isActive?: boolean;
  [key: string]: unknown;
};

export const settings = {
  countries: () => as<Country[] | CorePage<Country>>(apiService.getCountries(params({ limit: 100 }))),
  country: (countryId: string) => as<Country>(apiService.getCountryById(countryId)),
  createCountry: (body: Record<string, unknown>) => as<Country>(apiService.addCountry(body as never)),
  updateCountry: (countryId: string, body: Record<string, unknown>) =>
    as<Country>(apiService.updateCountry(countryId, body as never)),
  states: (countryId: string) => as<CountryState[] | CorePage<CountryState>>(apiService.getCountryStates(countryId)),
  state: (countryId: string, stateId: string) => as<CountryState>(apiService.getCountryStateById(countryId, stateId)),
  createState: (countryId: string, body: Record<string, unknown>) =>
    as<CountryState>(apiService.addCountryStates(countryId, [body] as never)),
  updateState: (countryId: string, stateId: string, body: Record<string, unknown>) =>
    as<CountryState>(apiService.updateCountryState(countryId, stateId, body as never)),
  deliveryPricing: () => as<Record<string, unknown>>(apiService.getDeliveryPricing()),
};

/** Platform-wide settings (one document in core): the fallback support emails and the withdrawal freeze. */
export type {
  PlatformSettingsResponseDto as PlatformSettings,
  UpdatePlatformSettingsRequestDto as PlatformSettingsUpdate,
  WithdrawalFreezeViewDto as WithdrawalFreeze,
  WithdrawalFreezeRequestDto as WithdrawalFreezeInput,
} from "@/services";

export const platformSettings = {
  get: () => apiService.getPlatformSettings(),
  /** Only the keys sent change; supportEmails: [] clears the list. Step-up protected (428 then X-MFA-Code). */
  update: (body: import("@/services").UpdatePlatformSettingsRequestDto) => apiService.updatePlatformSettings(body),
};

/** Feature flags: declared in the core (feature-flags.registry.ts), turned on and off here. */
export type { FeatureFlagResponseDto as FeatureFlag, FeatureFlagKey } from "@/services";

export const featureFlags = {
  list: () => apiService.adminListFeatureFlags(),
  /** Step-up protected (428 then X-MFA-Code). */
  setEnabled: (key: import("@/services").FeatureFlagKey, enabled: boolean) =>
    apiService.adminUpdateFeatureFlag(key, { enabled }),
};

// ── Rider documents ───────────────────────────────────────────────────────────

/**
 * What each state requires riders to hold (backend-api src/rider-documents): the catalog of document
 * types, each state's requirements and timings, the review queue, a rider's documents, and what is
 * expiring. Typed straight off the generated client.
 */
export type {
  RiderDocumentTypeDto as RiderDocumentType,
  StateRiderDocumentsDto as StateRiderDocuments,
  RiderDocumentsDto as RiderDocuments,
  RiderDocumentStatusDto as RiderDocumentStatus,
  RiderDocumentQueueItemDto as RiderDocumentQueueItem,
  RiderDocumentExpiringItemDto as RiderDocumentExpiringItem,
  CreateRiderDocumentTypeRequestDto as CreateRiderDocumentTypeInput,
  UpdateRiderDocumentTypeRequestDto as UpdateRiderDocumentTypeInput,
  UpdateStateRiderDocumentsRequestDto as UpdateStateRiderDocumentsInput,
  ReviewRiderDocumentRequestDto as ReviewRiderDocumentInput,
} from "@/services";
export { RiderDocumentState, RiderDocumentDecision, RiderDocumentSubmissionStatus } from "@/services";

export const riderDocuments = {
  types: () => apiService.adminListRiderDocumentTypes(),
  createType: (body: import("@/services").CreateRiderDocumentTypeRequestDto) =>
    apiService.adminCreateRiderDocumentType(body),
  updateType: (key: string, body: import("@/services").UpdateRiderDocumentTypeRequestDto) =>
    apiService.adminUpdateRiderDocumentType(key, body),
  stateRules: (stateId: string) => apiService.adminGetStateRiderDocuments(stateId),
  setStateRules: (stateId: string, body: import("@/services").UpdateStateRiderDocumentsRequestDto) =>
    apiService.adminUpdateStateRiderDocuments(stateId, body),
  queue: (query: Query) =>
    page<import("@/services").RiderDocumentQueueItemDto & Record<string, unknown>>(
      apiService.adminRiderDocumentQueue(params(query)),
    ),
  expiring: (query: Query) =>
    page<import("@/services").RiderDocumentExpiringItemDto & Record<string, unknown>>(
      apiService.adminExpiringRiderDocuments(params(query)),
    ),
  rider: (riderId: string) => apiService.adminGetRiderDocuments(riderId),
  review: (riderId: string, typeKey: string, body: import("@/services").ReviewRiderDocumentRequestDto) =>
    apiService.adminReviewRiderDocument(riderId, typeKey, body),
};

export const deliveryPrice = {
  analytics: (query?: Query) => as<Record<string, unknown>>(apiService.analytics(params(query))),
  config: () => as<Record<string, unknown>>(apiService.adminConfig()),
  updateConfig: (body: Record<string, unknown>) => as<Record<string, unknown>>(apiService.updateConfig(body as never)),
};

/** Some endpoints return a bare array and some a page; tables want one shape. */
export function asArray<T>(value: T[] | CorePage<T> | undefined | null): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : (value.results ?? []);
}

// ── CSV ───────────────────────────────────────────────────────────────────────

export function toCsv(rows: Record<string, unknown>[], columns: { key: string; label: string }[]) {
  const escape = (value: unknown) => {
    const text = value == null ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const head = columns.map((c) => escape(c.label)).join(",");
  const body = rows.map((row) => columns.map((c) => escape(row[c.key])).join(",")).join("\n");
  return `${head}\n${body}`;
}

export function downloadCsv(name: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Orders: populated shapes ──────────────────────────────────────────────────

/** What the order aggregations attach for the customer and the rider. */
export type OrderParty = Pick<User, "_id" | "firstname" | "lastname" | "photo" | "phone" | "isErased"> & {
  email?: string;
  /** Rider only, from the order detail aggregation. */
  reviews?: { average: number; count: number };
};

export type OrderRecipient = {
  _id?: string;
  name: string;
  phone: string;
  confirmationCode: string;
  status: string;
  completedAt?: string;
};

/** One stop on an order as the API returns it (pickup or drop-off). */
export type OrderStop = OrderLocation & {
  type?: "PICKUP" | "DROPOFF";
  status?: "PENDING" | "IN_TRANSIT" | "ARRIVED" | "COMPLETED" | "CANCELLED";
  position?: { type?: string; coordinates?: number[] };
  senderName?: string;
  senderPhone?: string;
  senderPhoto?: string;
  receiverName?: string;
  receiverPhone?: string;
  packageName?: string;
  description?: string;
  category?: string;
  confirmationCode?: string;
  recipients?: OrderRecipient[];
  amountTo?: number;
  distanceTo?: number;
  startedAt?: string;
  arrivedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelledBy?: string;
};

/**
 * An order row from GET /admins/orders or /admins/orders/:id. The list attaches
 * `user` and `rider` (name, phone, photo); the detail also attaches the coupon,
 * the order review and the rider's rating.
 */
export type OrderRow = Order & {
  user?: OrderParty | null;
  rider?: OrderParty | null;
  locations?: OrderStop[];
  totalAmount?: number;
  discountAmount?: number;
  discountType?: string;
  currency?: string;
  paidDate?: string;
  cancelledBy?: string;
  /** VENDOR_STOREFRONT = storefront, CUSTOMER_WEB = web, DEVELOPER_API = a developer's API key, absent = customer app. */
  channel?: string;
  /** Developer API orders: the team whose key created it (admin list only). */
  developerTeam?: { id: string; name: string } | null;
  offers?: unknown[];
  /** Admin list: how many rider offers the order has had, any status. */
  offersCount?: number;
  totalLocations?: number;
  confirmedLocations?: number;
  cancelledLocations?: number;
  ongoingLocations?: number;
  autoAcceptOffer?: boolean;
  minimumOfferPercentage?: number;
  maxRiderSurgePercentage?: number;
  businessId?: string;
  vehicleId?: string;
  coupon?: { code?: string; name?: string } | null;
  review?: { rating?: number; comment?: string; createdAt?: string } | null;
  /** Times an accepted rider was taken off before pickup, and the latest one. */
  riderReleaseCount?: number;
  lastRiderRelease?: import("@/services").OrderLastRiderRelease | null;
  /** Completed rider handoffs (after pickup) on the order. */
  handoffCount?: number;
  /** Order stacking: the rider's other orders when this one was assigned to them, and when. */
  stackedWithOrderIds?: import("@/services").Order["stackedWithOrderIds"];
  stackedAt?: import("@/services").Order["stackedAt"];
  /** The stacking mode that let the rider take this order. */
  stackMode?: import("@/services").Order["stackMode"];
};

export type OrderBid = {
  _id: string;
  amount: number;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
  updatedAt?: string;
  rider: OrderParty | null;
  riderStats: { totalBids: number; wonBids: number; avgBid: number } | null;
};

/** GET /admins/orders/:id/offers */
export type OrderOffers = {
  orderId: string;
  totalBids: number;
  uniqueRiders: number;
  lowestBid: number | null;
  highestBid: number | null;
  acceptedAmount: number | null;
  offers: OrderBid[];
};

// ── Vehicles and businesses: fuller shapes ────────────────────────────────────

/**
 * What the vehicle schema actually carries. The list populates `user`; the
 * single-vehicle route returns the bare document (userId / businessId only).
 */
export type VehicleRecord = Vehicle & {
  engineNumber?: string;
  chasisNumber?: string;
  photos?: string[];
  statusComment?: string;
  verifiedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  user?: User | null;
  business?: Business | null;
};

export type VehicleInput = {
  name: string;
  plateNumber: string;
  make: string;
  model: string;
  chasisNumber: string;
  engineNumber: string;
  photos: string[];
  color?: string;
};

export type BusinessAddress = {
  country?: string;
  state?: string;
  lga?: string;
  name?: string;
  latitude?: number;
  longitude?: number;
  branchName?: string;
  landmark?: string;
};

export type BusinessPreferences = {
  notification?: { email?: boolean; push?: boolean; sms?: boolean };
  orderRequestNotification?: { vibration?: boolean; sound?: boolean };
  bidding?: { priceSuggestion?: boolean; minus?: number; plus?: number };
  onboarding?: Record<string, unknown>;
};

/** The business document as GET /businesses/:id returns it. */
export type BusinessDetail = Business & {
  photo?: string;
  branchName?: string;
  website?: string;
  webhook?: string;
  aboutMe?: string;
  address?: BusinessAddress;
  country?: { name?: string; code?: string } | string;
  state?: { name?: string } | string;
  city?: { name?: string } | string;
  users?: string[];
  vehicles?: string[];
  preferences?: BusinessPreferences;
  isDeleted?: boolean;
  updatedAt?: string;
};

export type BusinessOrderStatistics = {
  total: number;
  completed: number;
  cancelled: number;
  single: number;
  batch: number;
  bulk: number;
};

/** Only `notification` and `onboarding` are persisted by the service today. */
export type BusinessPreferencesInput = {
  notification?: { email: boolean; push: boolean; sms: boolean };
  onboarding?: Record<string, unknown>;
};

// ── Admin section: typed rows for the logs and settings tabs ──────────────────

export type AuditLogRow = {
  _id: string;
  actionBy?: string;
  actionType?: string;
  action?: string;
  actionSuccessful?: boolean;
  requestUrl?: string;
  requestMethod?: string;
  ipAddress?: string;
  requestData?: unknown;
  responseData?: unknown;
  createdAt: string;
  [key: string]: unknown;
};

export type DataLogRow = {
  _id: string;
  data?: unknown;
  level?: "LOG" | "INFO" | "DEBUG" | "ERROR";
  logType?: "SYSTEM" | "USER";
  createdAt: string;
  [key: string]: unknown;
};

export const adminLogs = {
  auditLogs: (query: Query) => page<AuditLogRow>(apiService.findAll(params(query))),
  dataLogs: (query: Query) => page<DataLogRow>(apiService.getLogs(params(query))),
};

/** Country config as the core stores it; money fields are kobo. */
export type CountryConfig = {
  exchangeRate?: number;
  minimumOfferPercentage?: number;
  maxRiderSurgePercentage?: number;
  userWithdrawalLimits?: { minimumAmount?: number; maximumAmount?: number };
  businessWithdrawalLimits?: { minimumAmount?: number; maximumAmount?: number };
  referAndEarn?: boolean;
  referralEarnAmount?: number;
  ordersRequiredBeforeEarn?: number;
};

/** State config as the core stores it; money fields are kobo, distances km or metres as named. */
export type StateConfig = {
  basePricePerKm?: number;
  baseFuelPrice?: number;
  currentFuelPrice?: number;
  percentageCharge?: number;
  serviceCharge?: number;
  minimumOrderPrice?: number;
  distanceTaperThreshold?: number;
  distanceTaperBeyondRate?: number;
  maxRidersPerQuery?: number;
  maxActiveOrders?: number;
  /** Order stacking: a rider at maxActiveOrders may take one more order that is on their way (after pickup), up to maxStackedOrders. */
  stackingEnabled?: boolean;
  maxStackedOrders?: number;
  stackDropoffRadiusKm?: number;
  stackMaxDetourKm?: number;
  /** Order stacking, "next job": a rider finishing their run may take an order whose pickup is near their last drop-off. */
  nextNearbyEnabled?: boolean;
  nextPickupRadiusKm?: number;
  nextFinishWithinKm?: number;
  /** Order stacking, "same store" master switch; each store's own setting lives in the storefront admin. */
  sameStoreStackingEnabled?: boolean;
  /** Days stacking applies, 0 = Sunday ... 6 = Saturday (Lagos time); empty = every day. */
  stackingDays?: number[];
  maxDistanceRadius?: number;
  queueOrderByDefault?: boolean;
  locationUpdateEnabled?: boolean;
  locationUpdateFreeRadiusMeters?: number;
  locationUpdateMaxPerLocation?: number;
  locationUpdateMaxDeclinesPerLocation?: number;
  locationUpdateRiderAcceptTimeoutSec?: number;
  arrivalGateEnabled?: boolean;
  arrivalRadiusMeters?: number;
  etaEnabled?: boolean;
  etaAverageSpeedKmh?: number;
  /** Rider handoff after pickup. Money in kobo, distances as named, times in seconds or minutes as named. */
  handoffEnabled?: boolean;
  handoffRadiusKm?: number;
  handoffWidenRadiusKm?: number;
  handoffWidenAfterSec?: number;
  handoffAlertAfterSec?: number;
  handoffExpireAfterMin?: number;
  handoffRingSeconds?: number;
  handoffMinSharePct?: number;
  handoffMaxSharePct?: number;
  handoffBonusAmount?: number;
  handoffCancelCompensation?: number;
  handoffConfirmRadiusM?: number;
  handoffsPerOrder?: number;
  /** Up to 5 inboxes emailed when an urgent alert goes unclaimed for 2 minutes. Empty falls back to the platform list. */
  supportEmails?: string[];
  /** Rider releases ("Can't make it"): free early releases per Lagos day, then 7-day counted releases that ring later, alert staff, and pause. */
  releaseFreePerDay?: number;
  releaseAlertWeekly?: number;
  releasePauseWeekly?: number;
  releaseDeprioritizeWeekly?: number;
  /** Seconds a frequent releaser waits behind reliable riders. */
  releaseDeprioritizeDelaySec?: number;
  /** Delivery bonus: a store (or staff) may add a bonus to an order before ringing riders again, up to this cap (kobo). */
  dispatchBonusEnabled?: boolean;
  dispatchBonusMaxAmount?: number;
  /**
   * Pickup bonus: each rider rung one at a time or in a wave is offered min(max, ceil(km beyond freeKm) x perKm)
   * (kobo) for the ride to the pickup. Off once pickupBonusUntil (ISO) has passed; null means no end.
   */
  pickupBonusEnabled?: boolean;
  pickupBonusUntil?: string | null;
  pickupBonusFreeKm?: number;
  pickupBonusPerKm?: number;
  pickupBonusMax?: number;
};

export const settingsExtra = {
  /** POST /admin-configs/countries/:id/states takes an array of { name, code }; config is set with a PATCH afterwards. */
  createStates: (countryId: string, body: { name: string; code: string }[]) =>
    as<{ name: string; code: string }[]>(apiService.addCountryStates(countryId, body as never)),
};

// ── Delivery price calculator (this endpoint already returns naira, not kobo) ─

export type DeliveryPriceAnalytics = {
  range: { from: string; to: string };
  /** Naira per litre. */
  currentFuelPrice: number;
  quotes: {
    total: number;
    batchRate: number;
    avgDistanceKm: number;
    /** Naira. */
    avgPrice: number;
    perDay: { date: string; count: number; fuel: number }[];
    distanceBands: { band: string; count: number }[];
    topPickups: { area: string; count: number }[];
    topDropoffs: { area: string; count: number }[];
  };
  engagement: { share: number; copy: number; book: number; shareRate: number; bookRate: number };
  feedback: {
    total: number;
    verdicts: { too_low: number; fair: number; too_high: number };
    bySegment: { _id: { segment: string; verdict: string }; count: number }[];
    byBand: { _id: { band: string; verdict: string }; count: number }[];
    /** median is naira. */
    medianSuggestedByBand: { band: string; median: number; count: number }[];
  };
};

export type DeliveryCalcConfig = {
  maxExtraStops: number;
  staleDays: number;
  batchDiscountPercent: number;
  /** Naira snapshot of the core NG/EN state config, read only here. */
  corePricing?: { pricePerKm: number; minimum: number; fuelPrice: number };
};

/** What POST /admins/notifications/broadcasts/estimate actually returns (`total`, not `recipients`). */
export type BroadcastEstimate = { total?: number; recipients?: number; withPush: number; withEmail: number };

// ── Coupons ───────────────────────────────────────────────────────────────────

export type CouponType = "FIXED" | "PERCENTAGE";
export type CouponLifecycle = "ACTIVE" | "EXPIRED" | "EXHAUSTED" | "INACTIVE";

export type Person = {
  _id: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  phone?: string;
  photo?: string;
};

export type Coupon = {
  _id: string;
  code: string;
  name?: string;
  description?: string;
  currency: string;
  type: CouponType;
  /** Percentage (0–100) or a FIXED amount in kobo. */
  value: number;
  maxDiscount?: number;
  expirationDate: string;
  isActive: boolean;
  usageCount: number;
  limit: number;
  isOneTime: boolean;
  isGeneral: boolean;
  createdAt: string;
  updatedAt?: string;
  // Admin rollups
  lifecycle: CouponLifecycle;
  discountTotal: number;
  uniqueUsers: number;
  lastUsedAt?: string;
  groupNames: string[];
  isReward: boolean;
  [key: string]: unknown;
};

export type CouponInput = {
  code: string;
  name?: string;
  description?: string;
  currency: string;
  type: CouponType;
  value: number;
  maxDiscount?: number;
  expirationDate: string;
  limit: number;
  isActive?: boolean;
  isOneTime?: boolean;
  isGeneral?: boolean;
};

export type CouponUpdate = Partial<
  Pick<
    CouponInput,
    "name" | "description" | "expirationDate" | "limit" | "maxDiscount" | "isActive" | "isGeneral" | "isOneTime"
  >
>;

export type CouponUsage = {
  _id: string;
  couponId: string;
  userId: string;
  orderId: string;
  createdAt: string;
  discountAmount?: number;
  user?: Person;
  order?: {
    _id: string;
    orderNumber?: string;
    status?: string;
    type?: string;
    discountAmount?: number;
    totalAmountPayable?: number;
    currency?: string;
    createdAt?: string;
  };
  [key: string]: unknown;
};

export type CouponsSummary = {
  total: number;
  active: number;
  expiring7d: number;
  redemptions30d: number;
  redemptionsTotal: number;
  discount30d: number;
  discountTotal: number;
  rewardCoupons: number;
  rewardCouponsRedeemed: number;
  window: StatsWindow;
  current: { redemptions: number; discount: number; newCoupons: number };
  previous: { redemptions: number; discount: number; newCoupons: number };
  daily: { date: string; count: number; discount: number }[];
  topCoupons: { code: string; name?: string; count: number; discount: number }[];
};

export type CouponGroup = {
  _id: string;
  name: string;
  userCount: number;
  couponCount: number;
  coupons?: Pick<Coupon, "_id" | "code" | "name" | "isActive" | "expirationDate">[];
  users?: Person[];
  createdAt?: string;
  [key: string]: unknown;
};

export const coupons = {
  list: (query: Query) => page<Coupon>(apiService.listCoupons(params(query))),
  summary: (range?: RangeQuery) => get<CouponsSummary>("/admins/coupons/summary", range),
  get: (couponId: string) => as<Coupon>(apiService.getCoupon(couponId)),
  usages: (couponId: string, query: Query) => page<CouponUsage>(apiService.usages(params({ ...query, couponId }))),
  create: (body: CouponInput) => as<Coupon>(apiService.createCoupon(body as never)),
  update: (couponId: string, body: CouponUpdate) => as<Coupon>(apiService.updateCoupon(couponId, body as never)),
  deactivate: (code: string) => as<unknown>(apiService.deactivateCoupon(code)),
  groups: (query: Query) => page<CouponGroup>(apiService.listGroups(params(query))),
  group: (groupId: string) => as<CouponGroup>(apiService.getGroup(groupId)),
  createGroup: (body: { name: string; couponCodes: string[]; userIds?: string[] }) =>
    as<CouponGroup>(apiService.createGroup(body as never)),
  updateGroup: (groupId: string, body: { name?: string; couponCodes?: string[] }) =>
    as<CouponGroup>(apiService.updateGroup(groupId, body as never)),
  addGroupUsers: (groupId: string, userIds: string[]) =>
    as<CouponGroup>(apiService.addGroupUsers(groupId, { userIds })),
  removeGroupUsers: (groupId: string, userIds: string[]) =>
    as<CouponGroup>(apiService.removeGroupUsers(groupId, { userIds })),
};

// ── Referral programmes (admins/referrals) ─────────────────────────────────────
/**
 * One live programme per country and audience ("bring a customer", "bring a rider"): what the
 * inviter and the new person get and when. Typed off the generated contract; amounts in sub-units
 * of the programme's currency. Helpers (rewards in words, the form draft) live in ./referrals.ts.
 */
export type {
  AdminReferralItemDto as ReferralRow,
  AdminReferralProgramDto as ReferralProgram,
  CreateReferralProgramRequestDto as ReferralProgramInput,
  ListAdminReferralsResponseDto as ReferralList,
  ReferralProgramStatsResponseDto as ReferralProgramStats,
  ReferralRewardSpecDto as ReferralReward,
  ReferralTopReferrerDto as ReferralTopReferrer,
} from "@/services";

export const referrals = {
  programs: (query: Query = {}) =>
    apiService.adminListReferralPrograms(params<import("@/services").AdminListReferralProgramsParams>(query)),
  program: (programId: string) => apiService.adminGetReferralProgram(programId),
  createProgram: (body: import("@/services").CreateReferralProgramRequestDto) =>
    apiService.adminCreateReferralProgram(body),
  /** A partial change; send null to clear maxRewards, maxRewardsPerReferrer, startsAt or endsAt. */
  updateProgram: (programId: string, body: import("./referrals").ProgramUpdateBody) =>
    // The generated DTO has no `null`; the core accepts it to clear a limit or a date.
    apiService.adminUpdateReferralProgram(programId, body as import("@/services").UpdateReferralProgramRequestDto),
  setStatus: (programId: string, status: import("@/services").SetReferralProgramStatusRequestDto["status"]) =>
    apiService.adminSetReferralProgramStatus(programId, { status }),
  stats: (programId: string) => apiService.adminReferralProgramStats(programId),
  list: (query: Query = {}) =>
    apiService.adminListReferrals(params<import("@/services").AdminListReferralsParams>(query)),
  reject: (referralId: string, reason: string) => apiService.adminRejectReferral(referralId, { reason }),
};

// ── Achievements (customer badges) ────────────────────────────────────────────

export type AchievementCategory = "SINGLE" | "BATCH" | "BULK" | "WALLET" | "REFERRAL" | "SPECIAL";

export type AchievementDefinition = {
  key: string;
  category: AchievementCategory;
  title: string;
  description: string;
  icon: string;
  target: number;
  unit: string;
  tier: number;
  rewardPercent: number;
  unlockedCount: number;
  unlocked30d: number;
  rewardsIssued: number;
  rewardsRedeemed: number;
  discountTotal: number;
  [key: string]: unknown;
};

/** What every windowed summary echoes back so the tiles can be labelled. */
export type StatsWindow = { from: string; to: string; days: number; all: boolean };

export type AchievementWindow = { unlocks: number; rewardsIssued: number; rewardsRedeemed: number; discount: number };
export type AchievementBadgeRollup = {
  key: string;
  title: string;
  category: AchievementCategory;
  tier: number;
  icon: string;
  unlocks: number;
  previousUnlocks: number;
  lifetime: number;
  rewardsRedeemed: number;
};

export type AchievementsSummary = {
  badges: number;
  customersWithBadges: number;
  unlocksTotal: number;
  unlocks30d: number;
  rewardsIssued: number;
  rewardsRedeemed: number;
  rewardsOutstanding: number;
  discountTotal: number;
  rewardPercentByTier: Record<string, number>;
  rewardMaxDiscount: number;
  rewardValidityDays: number;
  window: StatsWindow;
  current: AchievementWindow;
  previous: AchievementWindow;
  daily: { date: string; count: number }[];
  byBadge: AchievementBadgeRollup[];
};

export type AchievementUnlock = {
  userId: string;
  key: string;
  title: string;
  category: AchievementCategory;
  unlockedAt: string;
  acknowledgedAt?: string;
  couponCode?: string;
  couponExpiresAt?: string;
  rewardState?: "REDEEMED" | "ACTIVE" | "EXPIRED" | "NONE";
  discountAmount?: number;
  user?: Person;
  [key: string]: unknown;
};

export type CustomerAchievement = {
  key: string;
  category: AchievementCategory;
  title: string;
  description: string;
  icon: string;
  target: number;
  progress: number;
  unit: string;
  status: "COMPLETED" | "IN_PROGRESS" | "PENDING";
  unlockedAt?: string;
  isNew: boolean;
  reward: { percent: number; maxDiscount: number; validityDays: number; couponCode?: string; expiresAt?: string };
};

export type CustomerAchievements = {
  results: CustomerAchievement[];
  unlockedCount: number;
  stats: Record<string, number>;
};

export const achievements = {
  catalogue: () => as<AchievementDefinition[]>(apiService.catalogue()),
  summary: (range?: RangeQuery) => get<AchievementsSummary>("/admins/achievements/summary", range),
  unlocks: (query: Query) => page<AchievementUnlock>(apiService.unlocks(params(query))),
  forUser: (userId: string) => as<CustomerAchievements>(apiService.forUser(userId)),
  grant: (userId: string, body: { key: string; reason?: string }) =>
    as<CustomerAchievements>(apiService.grant(userId, body)),
  revoke: (userId: string, key: string) => as<CustomerAchievements>(apiService.revoke(userId, key)),
};

// ── Support: issue reports ────────────────────────────────────────────────────

export type IssueStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED";
export type IssuePriority = "HIGH" | "MEDIUM" | "LOW";
export type IssueCategory =
  "ORDER" | "DELIVERY" | "RIDER_BEHAVIOUR" | "APP_TECHNICAL" | "PAYMENT_REFUND" | "SAFETY_SECURITY" | "OTHER";
export type IssueSubjectType = "ORDER" | "TRANSACTION" | "GENERAL";

export type IssueNote = { _id?: string; adminId: string | Person; note: string; createdAt: string };

export type Issue = {
  _id: string;
  reference: string;
  userId: string;
  subjectType: IssueSubjectType;
  orderId?: string;
  transactionId?: string;
  category: IssueCategory;
  priority: IssuePriority;
  description: string;
  attachments: string[];
  status: IssueStatus;
  resolution?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  assignedTo?: string;
  firstResponseAt?: string;
  notes?: IssueNote[];
  noteCount?: number;
  createdAt: string;
  updatedAt?: string;
  user?: Person;
  assignee?: Person;
  order?: {
    _id: string;
    orderNumber?: string;
    status?: string;
    type?: string;
    totalAmountPayable?: number;
    currency?: string;
    createdAt?: string;
  };
  transaction?: {
    _id: string;
    reference?: string;
    amount?: number;
    currency?: string;
    status?: string;
    purpose?: string;
    createdAt?: string;
  };
  [key: string]: unknown;
};

export type IssuesSummary = {
  open: number;
  inReview: number;
  unassigned: number;
  highPriorityOpen: number;
  resolved7d: number;
  new7d: number;
  avgResolutionHours: number | null;
  avgFirstResponseHours: number | null;
  overdue: number;
  byCategory: { key: string; count: number }[];
  byPriority: { key: string; count: number }[];
  window: StatsWindow;
  current: IssuesWindow;
  previous: IssuesWindow;
  daily: { date: string; opened: number; resolved: number }[];
};
export type IssuesWindow = {
  opened: number;
  resolved: number;
  avgResolutionHours: number | null;
  avgFirstResponseHours: number | null;
};

export const issues = {
  list: (query: Query) => page<Issue>(apiService.listIssues(params(query))),
  summary: (range?: RangeQuery) => get<IssuesSummary>("/admins/issues/summary", range),
  get: (issueId: string) => as<Issue>(apiService.getIssue(issueId)),
  forUser: (userId: string, query: Query) => page<Issue>(apiService.listUserIssues(params({ ...query, userId }))),
  updateStatus: (issueId: string, body: { status: IssueStatus; resolution?: string }) =>
    as<Issue>(apiService.updateStatus(issueId, body as never)),
  assign: (issueId: string, adminId: string | null) => as<Issue>(apiService.assign(issueId, { adminId } as never)),
  updatePriority: (issueId: string, priority: IssuePriority) =>
    as<Issue>(apiService.updatePriority(issueId, { priority } as never)),
  addNote: (issueId: string, note: string) => as<Issue>(apiService.addNote(issueId, { note })),
};

// ── In-app announcements ("what's new" popups) ────────────────────────────────

/**
 * Typed straight off the generated contract — the shape the pages read IS the DTO. New
 * namespaces should look like this rather than re-declaring the types above.
 */
export type {
  Announcement,
  AnnouncementAction,
  AnnouncementActionDto,
  AnnouncementReceiptRowDto,
  AnnouncementsSummaryResponseDto as AnnouncementsSummary,
  AppScreenDto as AppScreen,
  AppScreensResponseDto as AppScreens,
  CreateAnnouncementRequestDto as AnnouncementInput,
  UpdateAnnouncementRequestDto as AnnouncementUpdate,
} from "@/services";
export { AnnouncementActionType, AnnouncementAudience, AnnouncementOutcome, AnnouncementStatus } from "@/services";

export const announcements = {
  list: (query: Query) => page<import("@/services").Announcement>(apiService.adminListAnnouncements(params(query))),
  summary: () => apiService.adminAnnouncementsSummary(),
  screens: () => apiService.adminListAnnouncementScreens(),
  get: (announcementId: string) => apiService.adminGetAnnouncement(announcementId),
  receipts: (announcementId: string, query: Query) =>
    page<import("@/services").AnnouncementReceiptRowDto>(
      apiService.adminListAnnouncementReceipts(params({ ...query, announcementId })),
    ),
  create: (body: import("@/services").CreateAnnouncementRequestDto) => apiService.adminCreateAnnouncement(body),
  update: (announcementId: string, body: import("@/services").UpdateAnnouncementRequestDto) =>
    apiService.adminUpdateAnnouncement(announcementId, body),
  setStatus: (announcementId: string, status: import("@/services").AnnouncementStatus) =>
    apiService.adminUpdateAnnouncementStatus(announcementId, { status }),
  remove: (announcementId: string) => apiService.adminDeleteAnnouncement(announcementId),
};

// ── Rider insights (admins/riders/:riderId/insights/*) ──────────────────────────
/**
 * The same insights a rider sees in the app, for staff, plus an admin-only `profile` and, on the
 * overview, `requests` (accepted vs passed, "Not now"). Typed off the
 * generated contract. The endpoints take the rider app's `dateRange` ("from,to"); all time starts at
 * the platform's launch year.
 */
export type {
  AchievementsResponseDto as RiderAchievements,
  EarningsSeriesResponseDto as RiderEarningsSeries,
  LeaderboardResponseDto as RiderRank,
  MyMapResponseDto as RiderDeliveryMap,
  RiderAdminInsightsOverviewResponseDto as RiderInsightsOverview,
  RiderAdminInsightsResponseDto as RiderInsightsProfile,
  RiderRequestStatsDto as RiderRequestStats,
} from "@/services";

// ── Rider releases (admins/riders/:riderId/releases) ─────────────────────────────
/**
 * Trips the rider was taken off before pickup: their own "Can't make it" (free in the first two
 * minutes, counted as a cancellation after), or the store's "Find another rider".
 */
export type {
  AdminRiderReleasesResponseDto as RiderReleases,
  RiderReleaseItemDto as RiderReleaseItem,
} from "@/services";

export const riderReleases = {
  list: (riderId: string) => apiService.adminListRiderReleases(riderId),
};

/** GET /admins/orders/:orderId/rider-history: one stint per rider who held the order, oldest first. */
export type {
  AdminOrderRiderHistoryResponseDto as OrderRiderHistory,
  OrderRiderStintDto as OrderRiderStint,
  RiderStintOutcome,
} from "@/services";

export const toDateRange = (range: RangeQuery) =>
  range.all ? "2020-01-01" : range.from ? [range.from, range.to].filter(Boolean).join(",") : undefined;

type RiderParam = { riderId: string };

export const riderInsights = {
  overview: (riderId: string, range: RangeQuery) =>
    apiService.adminGetRiderInsightsOverview(params({ riderId, dateRange: toDateRange(range) }) as RiderParam),
  earnings: (riderId: string, range: RangeQuery, bucket?: "day" | "week" | "month") =>
    apiService.adminGetRiderEarningsSeries(params({ riderId, dateRange: toDateRange(range), bucket }) as RiderParam),
  map: (riderId: string, range: RangeQuery) =>
    apiService.adminGetRiderDeliveryMap(params({ riderId, dateRange: toDateRange(range) }) as RiderParam),
  rank: (riderId: string, range: RangeQuery, scope?: "state" | "country") =>
    apiService.adminGetRiderRank(params({ riderId, dateRange: toDateRange(range), scope }) as RiderParam),
  achievements: (riderId: string) => apiService.adminGetRiderAchievements(riderId),
  profile: (riderId: string, range: RangeQuery) =>
    apiService.adminGetRiderInsightsProfile(params({ riderId, dateRange: toDateRange(range) }) as RiderParam),
};

// ── Rider stats (admins/riders/stats) ───────────────────────────────────────────
/**
 * A month's top riders (Lagos time), optionally in one state: fastest, most km, most deliveries, most
 * reliable. Card-safe by design: display names and photos, never a phone number.
 */
export type {
  RiderMonthlyStatsResponseDto as RiderMonthlyStats,
  RiderMonthlyStatEntryDto as RiderMonthlyStatEntry,
  RiderStatsStateDto as RiderStatsState,
} from "@/services";
export type RiderMonthlyStatsQuery = { month?: string; stateCode?: string; minDeliveries?: number };

export const riderStats = {
  monthly: (query: RiderMonthlyStatsQuery) =>
    apiService.adminRiderMonthlyStats(params<import("@/services").AdminRiderMonthlyStatsParams>(query)),
};

// ── Rider handoffs (admins/handoffs, admins/orders/:orderId/handoffs) ────────────
/**
 * A rider who has picked up an order hands it to another rider (bike trouble, an accident, being
 * stopped). Typed off the generated contract. Shares, bonus and compensation are kobo, gross.
 */
export type {
  AdminBulkReviewHandoffsRequestDto as HandoffBulkReviewInput,
  AdminBulkReviewHandoffsResponseDto as HandoffBulkReviewResult,
  AdminHandoffDto as Handoff,
  AdminHandoffRiderDto as HandoffRider,
  AdminHandoffsSummaryResponseDto as HandoffsSummary,
  AdminReviewHandoffRequestDto as HandoffReviewInput,
  AdminStartHandoffRequestDto as HandoffStartInput,
} from "@/services";
export {
  HandoffBonusAction,
  HandoffBonusStatus,
  HandoffCountDecision,
  HandoffFlag,
  HandoffReason,
  HandoffReviewDecision,
  HandoffStatus,
} from "@/services";

export const handoffs = {
  /** status is a comma list; flagged=true; review=pending; riderId matches either rider; from/to are ISO dates. */
  list: (query: Query) => page<import("@/services").AdminHandoffDto>(apiService.adminListHandoffs(params(query))),
  summary: () => apiService.adminHandoffsSummary(),
  get: (handoffId: string) => apiService.adminGetHandoff(handoffId),
  forOrder: (orderId: string) => apiService.adminListOrderHandoffs(orderId),
  start: (body: import("@/services").AdminStartHandoffRequestDto) => apiService.adminStartHandoff(body),
  startSearch: (handoffId: string, note?: string) =>
    apiService.adminStartHandoffSearch(handoffId, note ? { note } : {}),
  assign: (handoffId: string, riderId: string) => apiService.adminAssignHandoffRider(handoffId, { riderId }),
  cancel: (handoffId: string, note?: string) => apiService.adminCancelHandoff(handoffId, note ? { note } : {}),
  dropRider: (handoffId: string, note?: string) => apiService.adminDropHandoffRider(handoffId, note ? { note } : {}),
  /** The new bonus in kobo; it must be higher than the current one. */
  raiseBonus: (handoffId: string, amount: number) => apiService.adminRaiseHandoffBonus(handoffId, { amount }),
  review: (handoffId: string, body: import("@/services").AdminReviewHandoffRequestDto) =>
    apiService.adminReviewHandoff(handoffId, body),
  bulkReview: (body: import("@/services").AdminBulkReviewHandoffsRequestDto) =>
    apiService.adminBulkReviewHandoffs(body),
};

// ── Admin alerts (admins/alerts) ─────────────────────────────────────────────────
/**
 * Things a person must act on now (an accident handoff, nobody taking a handoff, a code lockout).
 * One live alert per problem; repeats bump `occurrences`. Pushed live on the orders socket.
 */
export type {
  AdminAlertDto as AdminAlert,
  AdminAlertsSummaryResponseDto as AlertsSummary,
  AdminAlertTypeCountDto as AlertTypeCount,
} from "@/services";
export { AdminAlertSeverity, AdminAlertStatus } from "@/services";

export const alerts = {
  /** status is a comma list (default OPEN,CLAIMED); mine=true for alerts I claimed; type narrows. */
  list: (query: Query) => page<import("@/services").AdminAlertDto>(apiService.adminListAlerts(params(query))),
  summary: () => apiService.adminAlertsSummary(),
  claim: (alertId: string) => apiService.adminClaimAlert(alertId),
  resolve: (alertId: string, note?: string) => apiService.adminResolveAlert(alertId, note ? { note } : {}),
  /** Sends a sample urgent alert email: to a state's support emails, or the platform list when no codes are given. */
  testEmail: (body: import("@/services").AdminTestAlertEmailRequestDto = {}) =>
    apiService.adminSendTestAlertEmail(body),
};

// ── Message log (admins/messages) ────────────────────────────────────────────────
/**
 * Every SMS (Termii) and email (SMTP) the platform handed to a provider, with the provider's
 * answer. Subjects, bodies and errors are redacted by core before they are stored (codes, tokens,
 * secret link parameters), and `to` is shown exactly as core returns it. Lists omit the body.
 * Dates are ISO instants (`dateFrom` / `dateTo`, both inclusive); the summary defaults to 7 days.
 */
export type {
  AdminMessageChannelCountDto as MessageChannelCount,
  AdminMessageDto as OutboundMessage,
  AdminMessageProviderResponseDto as MessageProviderResponse,
  AdminMessagesSummaryResponseDto as MessagesSummary,
  AdminTermiiBalanceDto as TermiiBalance,
} from "@/services";
export {
  OutboundMessageChannel,
  OutboundMessageProvider,
  OutboundMessagePurpose,
  OutboundMessageSkipReason,
  OutboundMessageStatus,
} from "@/services";

export const messages = {
  /** channel, status, skipReason, provider, purpose, recipient, template, userId, orderId, dateFrom, dateTo, page, limit. */
  list: (query: Query) => page<import("@/services").AdminMessageDto>(apiService.adminListMessages(params(query))),
  summary: (range: { dateFrom?: string; dateTo?: string } = {}) => apiService.adminMessagesSummary(params(range)),
  get: (messageId: string) => apiService.adminGetMessage(messageId),
};

// ── Email templates (admins/email-templates) ─────────────────────────────────────
/**
 * The email registry: every template the platform sends, rendered from the code version this
 * core build ships (not the stored copy). Previews come back as a full HTML document for an
 * iframe `srcDoc` plus the plain-text part. Test sends go through the real queue with sample
 * data and a "[Test] " subject, to 1..5 addresses, 10 requests a minute per admin.
 */
export type {
  EmailTemplatePreviewResponseDto as EmailPreview,
  EmailTemplateSummaryDto as EmailTemplate,
  SendTestEmailsResponseDto as TestEmailsResult,
  TestEmailQueuedDto as TestEmailQueued,
} from "@/services";
export { EmailAudience, EmailCategory } from "@/services";

/** `templateKey` value that sends every template in the registry. */
export const ALL_EMAIL_TEMPLATES = "ALL";

export const emailTemplates = {
  list: () => apiService.adminListEmailTemplates(),
  preview: (key: string) => apiService.adminPreviewEmailTemplate(key),
  /** Renders with these values merged over the sample data (core escapes them). */
  previewWith: (key: string, variables: Record<string, unknown>) =>
    apiService.adminPreviewEmailTemplateWithVariables(key, { variables }),
  /** One key, or ALL_EMAIL_TEMPLATES, to 1..5 addresses. */
  sendTests: (templateKey: string, recipients: string[]) => apiService.adminSendTestEmails({ templateKey, recipients }),
};

// ── Email controls (admins/email-templates/controls) ────────────────────────────
/**
 * Which emails the platform holds back: one switch per email (essential emails are locked on), a
 * marketing pause and a pause of everything non-essential. Every write answers the full controls
 * document. Writes are SUPER_ADMIN only and step-up protected (428 then X-MFA-Code, handled by the
 * client); reads are open to every staff role. A reason is required to turn off or to pause.
 */
export type {
  EmailControlsResponseDto as EmailControls,
  EmailTemplateControlDto as EmailTemplateControl,
  EmailPauseViewDto as EmailPause,
  EmailPauseRequestDto as EmailPauseInput,
} from "@/services";

export const emailControls = {
  get: () => apiService.adminGetEmailControls(),
  /** Turning off needs a reason (max 280); turning back on may carry one for the audit log. */
  setTemplate: (key: string, body: import("@/services").SetEmailTemplateEnabledRequestDto) =>
    apiService.adminSetEmailTemplateEnabled(key, body),
  /** `{ active: true, reason, until? }` pauses, `{ active: false, reason? }` lifts. */
  pauseMarketing: (body: import("@/services").EmailPauseRequestDto) => apiService.adminPauseMarketingEmails(body),
  pauseNonEssential: (body: import("@/services").EmailPauseRequestDto) => apiService.adminPauseNonEssentialEmails(body),
};

// ── Developers (admins/developers, admins/developer-monitoring) ─────────────────
/**
 * Developer API teams: the live-access review queue, each team's usage, and the staff actions on
 * it (approve or reject live access, suspend live mode or the whole team, revoke one key). Every
 * action except approve and the restores takes a reason, which the developer sees.
 */
export type {
  AdminDeveloperRowDto as DeveloperRow,
  AdminDeveloperDetailDto as DeveloperDetail,
  AdminDeveloperKeyDto as DeveloperKey,
  AdminDeveloperMemberDto as DeveloperMember,
  AdminDeveloperModeDto as DeveloperModeStats,
  DeveloperMonitoringDto as DeveloperMonitoring,
  DeveloperMonitoringWindowDto as DeveloperMonitoringWindow,
} from "@/services";
export type DeveloperLiveStatus = import("@/services").AdminDeveloperRowDto["liveStatus"];
/** How riders were priced on an order: each order picks its own through the API (fixed when it sends none). */
export type DeveloperPricingMode = import("@/services").AdminDeveloperPricingModeStatsDto["pricingMode"];
export type {
  AdminDeveloperPricingStatsDto as DeveloperPricingStats,
  AdminDeveloperPricingModeStatsDto as DeveloperPricingModeStats,
} from "@/services";
export type {
  AdminDeveloperSettingsDto as DeveloperSettings,
  AdminDeveloperInvitationDto as DeveloperInvitation,
  AdminDeveloperWebhookEndpointDto as DeveloperWebhookEndpoint,
  StaffTeamAuditLogDto as DeveloperActivity,
  AdminIncidentDto as DeveloperIncident,
  RequestLogDto as DeveloperRequestLog,
  RequestLogDetailDto as DeveloperRequestLogDetail,
  WebhookDeliveryDto as DeveloperWebhookDelivery,
  PublicWalletTransactionDto as DeveloperTransaction,
  UsageDto as DeveloperUsage,
} from "@/services";
export type DeveloperUsagePeriod = import("@/services").UsageDto["period"];

export const developers = {
  /**
   * liveStatus=PENDING is the review queue, oldest request first; search matches name, handle, company or email.
   * pricingMode narrows to teams whose live orders in the last 30 days mostly used that mode.
   */
  list: (query: Query) =>
    page<import("@/services").AdminDeveloperRowDto>(apiService.adminListDevelopers(params(query))),
  get: (teamId: string) => apiService.adminGetDeveloper(teamId),
  /** Read-only: the last 30 days of live orders by the pricing mode each used. Always all four modes, kobo amounts. */
  pricingStats: (teamId: string) => apiService.adminDeveloperPricingStats(teamId),
  approve: (teamId: string) => apiService.adminApproveDeveloperLive(teamId),
  reject: (teamId: string, reason: string) => apiService.adminRejectDeveloperLive(teamId, { reason }),
  /** Live mode only: test keys keep working. */
  suspendLive: (teamId: string, reason: string) => apiService.adminSuspendDeveloperLive(teamId, { reason }),
  unsuspendLive: (teamId: string) => apiService.adminUnsuspendDeveloperLive(teamId),
  /** The whole team: every key, test and live, is refused on its next request. */
  suspendTeam: (teamId: string, reason: string) => apiService.adminSuspendDeveloperTeam(teamId, { reason }),
  restoreTeam: (teamId: string) => apiService.adminRestoreDeveloperTeam(teamId),
  revokeKey: (teamId: string, keyId: string, reason: string) =>
    apiService.adminRevokeDeveloperKey(teamId, keyId, { reason }),
  monitoring: () => apiService.adminGetDeveloperMonitoring(),

  // The public status page's incidents (step 15.6). Everything posted here is public at once.
  /** Open incidents first, then the latest 50 resolved. */
  incidents: () => apiService.adminListDeveloperIncidents(),
  /** Opens an incident with its first public update. */
  openIncident: (body: import("@/services").CreateIncidentRequestDto) => apiService.adminCreateDeveloperIncident(body),
  /** Posts a public update; status `resolved` closes the incident. `recordId` is the incident's record_id. */
  updateIncident: (recordId: string, body: import("@/services").IncidentUpdateRequestDto) =>
    apiService.adminUpdateDeveloperIncident(recordId, body),

  // The team page, read-only. Lists are the Developer API's cursor lists: { data, has_more }, paged with starting_after.
  /** The team's audit trail, with the staff member behind each staff action. event narrows (`key.` for an area). */
  activity: (teamId: string, query: Query = {}) =>
    apiService.adminListDeveloperActivity({
      teamId,
      ...params<Omit<import("@/services").AdminListDeveloperActivityParams, "teamId">>(query),
    }),
  /** Orders per day, spend, API errors and webhook success for one mode over 7d, 30d or 90d. */
  usage: (teamId: string, livemode: boolean, period: DeveloperUsagePeriod) =>
    apiService.adminGetDeveloperUsage({ teamId, livemode: livemode ? "true" : "false", period }),
  requestLogs: (teamId: string, query: Query = {}) =>
    apiService.adminListDeveloperRequestLogs({
      teamId,
      ...params<Omit<import("@/services").AdminListDeveloperRequestLogsParams, "teamId">>(query),
    }),
  /** One request in full: query, IP, user agent and the redacted bodies. */
  requestLog: (teamId: string, logId: string) => apiService.adminGetDeveloperRequestLog(teamId, logId),
  /** Each endpoint with its last 7 days of deliveries; both modes unless livemode is given. */
  webhookEndpoints: (teamId: string, query: Query = {}) =>
    apiService.adminListDeveloperWebhookEndpoints({
      teamId,
      ...params<Omit<import("@/services").AdminListDeveloperWebhookEndpointsParams, "teamId">>(query),
    }),
  webhookDeliveries: (teamId: string, endpointId: string, query: Query = {}) =>
    apiService.adminListDeveloperWebhookDeliveries({
      teamId,
      endpointId,
      ...params<Omit<import("@/services").AdminListDeveloperWebhookDeliveriesParams, "teamId" | "endpointId">>(query),
    }),
  /** The wallet's transactions in one mode (test unless livemode=true); type=credit|debit narrows. */
  transactions: (teamId: string, query: Query = {}) =>
    apiService.adminListDeveloperTransactions({
      teamId,
      ...params<Omit<import("@/services").AdminListDeveloperTransactionsParams, "teamId">>(query),
    }),
  /**
   * Credits the team's live wallet, e.g. a dispute refund; the platform wallet pays it. Amount in kobo; orderId is
   * one of the team's live orders (number, id or ord_…). The same credit again within 10 minutes is refused (409).
   */
  creditWallet: (teamId: string, body: import("@/services").AdminDeveloperWalletCreditRequestDto) =>
    apiService.adminCreditDeveloperWallet(teamId, body),
};
