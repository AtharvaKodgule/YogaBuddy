import { auth } from '../firebase';

export function useRequireVerification(currentRoute) {
    const user = auth.currentUser;
    
    // Check if the user is authenticated but their email is NOT verified.
    const isUnverified = user ? user.emailVerified === false : false;
    
    // Only intercept if they are trying to access the specified protected routes.
    const isProtected = ['/map', '/workout'].includes(currentRoute);

    return {
        requiresVerification: isUnverified && isProtected
    };
}
