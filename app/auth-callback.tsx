import { Redirect } from 'expo-router';

// Google devuelve a esta ruta. La sesión ya la lee AuthProvider, así que solo volvemos al inicio.
export default function AuthCallback() {
  return <Redirect href="/" />;
}
