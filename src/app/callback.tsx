import { Redirect } from 'expo-router';

/**
 * Where AuthKit returns after sign-in on phones (dawa://callback). The browser sheet hands the code
 * to the app directly, but Android can also open this address in the app: send it home.
 */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
