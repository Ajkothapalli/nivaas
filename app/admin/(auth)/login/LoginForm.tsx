'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { signIn, type LoginState } from '../../actions'

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? 'Signing in…' : 'Sign in'}
    </Button>
  )
}

export function LoginForm() {
  const [state, action] = useFormState<LoginState, FormData>(signIn, {})

  return (
    <form action={action} className="flex flex-col gap-4">
      <Input id="email" name="email" type="email" label="Email" autoComplete="email" required />
      <Input
        id="password"
        name="password"
        type="password"
        label="Password"
        autoComplete="current-password"
        required
      />
      {state.error && (
        <p role="alert" className="text-sm text-error">
          {state.error}
        </p>
      )}
      <SubmitButton />
    </form>
  )
}
