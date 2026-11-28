// Authenticated user data carried inside the JWT ("role" is the name of the role)
export interface AuthPayload {
    id: number;
    email: string;
    role: string;
}
