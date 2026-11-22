import React, { useState } from 'react';
import { Screen, Card, TextField, Button, Banner, useToast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { isValidPassword, PASSWORD_MIN } from '../../utils/format';

// Any logged-in user changes their own password. The server then ends every session, so we log out.
export default function ChangePasswordScreen({ navigation }) {
  const { logout } = useAuth();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const edit = (setter) => (v) => { setter(v); setError(''); };

  const submit = async () => {
    if (!current) return setError('Enter your current password');
    if (!isValidPassword(next)) return setError(`New password must be at least ${PASSWORD_MIN} characters`);
    if (next === current) return setError('New password must be different from the current one');
    if (next !== again) return setError('The two new passwords do not match');
    setError(''); setBusy(true);
    try {
      await api.auth.changePassword({ currentPassword: current, newPassword: next });
      toast.success('Password changed. Please log in again.');
      await logout(); // the navigator returns to the login screen by itself
    } catch (e) {
      setError(e.message || 'Could not change the password');
      setBusy(false);
    }
  };

  return (
    <Screen title="Change password" subtitle="Keep your account safe" onBack={navigation.goBack}>
      <Banner text="After you change your password you will be logged out on every device and must log in again with the new one." />
      {error ? <Banner tone="danger" text={error} /> : null}
      <Card>
        <TextField label="Current password" icon="lock-outline" secureTextEntry autoCapitalize="none" value={current} onChangeText={edit(setCurrent)} />
        <TextField label="New password" icon="lock-plus-outline" secureTextEntry autoCapitalize="none" placeholder={`At least ${PASSWORD_MIN} characters`} value={next} onChangeText={edit(setNext)} />
        <TextField label="Confirm new password" icon="lock-check-outline" secureTextEntry autoCapitalize="none" placeholder="Type it again" value={again} onChangeText={edit(setAgain)} />
        <Button title="Change password" icon="check" loading={busy} onPress={submit} />
      </Card>
    </Screen>
  );
}
