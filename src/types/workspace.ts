import type { ACCOUNT_VIEWS, THEMES } from '@/constants/strings'
import type { AuthUser, UserRole } from "./Auth";

export type Theme = (typeof THEMES)[keyof typeof THEMES];
export type AccountView = (typeof ACCOUNT_VIEWS)[keyof typeof ACCOUNT_VIEWS]
export type ProductContextValue = {
    role: UserRole;
    preview: boolean;
    basePath: string;
    user: AuthUser | null;
};
