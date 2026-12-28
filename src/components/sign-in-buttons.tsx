import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { appleSignInAvailable, type Provider } from '@/lib/firebase';

/** Google, and Apple where the phone has it. */
export function SignInButtons({ kind, disabled, onPick }: { kind?: 'primary' | 'secondary'; disabled?: boolean; onPick: (p: Provider) => void }) {
  const scheme = useColorScheme();
  const [apple, setApple] = useState(false);
  useEffect(() => {
    Promise.resolve(appleSignInAvailable()).then((v) => setApple(!!v));
  }, []);
  return (
    <>
      <Button kind={kind} title="Continue with Google" onPress={() => onPick('google')} disabled={disabled} />
      {apple ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={Radius.pill}
          style={{ height: 50 }}
          onPress={() => { if (!disabled) onPick('apple'); }}
        />
      ) : null}
    </>
  );
}
