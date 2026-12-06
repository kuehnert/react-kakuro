import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth';
import { AuthForm, Field } from './AuthForm';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <AuthForm
      title="Anmelden"
      submit="Anmelden"
      onSubmit={async d => {
        await login(String(d.get('email')), String(d.get('password')));
        if (location.key === 'default') navigate('/');
        else navigate(-1);
      }}
      footer={
        <>
          Noch kein Konto?{' '}
          <Link to="/registrieren" className="text-indigo-600 underline dark:text-indigo-400">
            Registrieren
          </Link>
        </>
      }
    >
      <Field label="E-Mail" name="email" type="email" autoComplete="email" />
      <Field label="Passwort" name="password" type="password" autoComplete="current-password" />
    </AuthForm>
  );
}
