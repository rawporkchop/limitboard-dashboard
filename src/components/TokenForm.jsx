import { useState } from 'react';

export default function TokenForm({ onSubmit }) {
  const [value, setValue] = useState('');
  return (
    <form
      className="auth"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value.trim());
        setValue('');
      }}
    >
      <label htmlFor="token">Token</label>
      <input
        id="token"
        type="password"
        autoComplete="off"
        spellCheck="false"
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit">Open</button>
    </form>
  );
}
