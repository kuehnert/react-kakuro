import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth';
import { AuthForm, Field } from './AuthForm';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  return (
    <AuthForm
      title="Konto anlegen"
      submit="Registrieren"
      onSubmit={async d => {
        await register(String(d.get('name')), String(d.get('email')), String(d.get('password')));
        navigate('/');
      }}
      footer={
        <>
          Schon registriert?{' '}
          <Link to="/login" className="text-indigo-600 underline dark:text-indigo-400">
            Anmelden
          </Link>
        </>
      }
    >
      <Field label="Name" name="name" autoComplete="nickname" minLength={2} maxLength={32} />
      <Field label="E-Mail" name="email" type="email" autoComplete="email" />
      <Field label="Passwort (mind. 8 Zeichen)" name="password" type="password" autoComplete="new-password" minLength={8} />
    </AuthForm>
  );
}
