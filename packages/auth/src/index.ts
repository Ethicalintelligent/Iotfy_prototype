// @iotify/auth: demo sign-in, one session per app, roles, white-label branding and support sessions.
export * from './logic';
export { hashPassword, verifyPassword, PBKDF2_ITERATIONS } from './password';
export {
  AuthProvider,
  useAuth,
  appLink,
  appUrls,
  type AuthValue,
  type SupportState,
} from './AuthProvider';
export {
  useActivitySave,
  useActivityLog,
  activityEventRow,
  activityRows,
  withActivity,
  deviceText,
  type ActivityScope,
  type ActivityContext,
  type ActivityRow,
  type ActivityEvent,
} from './activity';
export { SignInPage, type SignInPageProps } from './SignInPage';
export { UserMenu } from './UserMenu';
export {
  SignInAccounts,
  SignInDetailsDialog,
  type SignInAccountsProps,
} from './SignInAccounts';
export {
  SupportBanner,
  SupportDialog,
  SupportAccessCard,
  SupportLog,
  SupportRoute,
} from './support';
