export function mapFirebaseError(errorCode) {
    switch (errorCode) {
        case 'auth/email-already-in-use':
            return "This email is already registered. Try logging in.";
        case 'auth/invalid-email':
            return "Please enter a valid email address.";
        case 'auth/weak-password':
            return "Your password is too weak. Please use at least 8 characters.";
        case 'auth/user-not-found':
            return "We couldn't find an account with that email.";
        case 'auth/wrong-password':
            return "Incorrect password. Please try again.";
        case 'auth/too-many-requests':
            return "Too many failed attempts. Please try again later.";
        case 'auth/network-request-failed':
            return "Network error. Please check your connection.";
        default:
            return "An unexpected error occurred. Please try again.";
    }
}
