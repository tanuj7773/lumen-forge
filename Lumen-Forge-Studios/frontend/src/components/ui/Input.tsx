import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, hint, className = '', id, ...props }) => {
  const inputId = id || label?.toLowerCase().replace(/\s/g, '-');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && (
        <label htmlFor={inputId} style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)' }}>
          {label}
          {props.required && <span style={{ color: 'var(--accent-purple)', marginLeft: 4 }}>*</span>}
        </label>
      )}
      <input
        id={inputId}
        className={`input ${error ? 'border-red-500' : ''} ${className}`}
        style={error ? { borderColor: '#f87171' } : undefined}
        {...props}
      />
      {error && <p style={{ fontSize: 12, color: '#f87171', margin: 0 }}>{error}</p>}
      {hint && !error && <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>{hint}</p>}
    </div>
  );
};

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea: React.FC<TextareaProps> = ({ label, error, hint, className = '', id, ...props }) => {
  const inputId = id || label?.toLowerCase().replace(/\s/g, '-');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && (
        <label htmlFor={inputId} style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)' }}>
          {label}
          {props.required && <span style={{ color: 'var(--accent-purple)', marginLeft: 4 }}>*</span>}
        </label>
      )}
      <textarea
        id={inputId}
        className={`input ${error ? 'border-red-500' : ''} ${className}`}
        style={error ? { borderColor: '#f87171' } : undefined}
        {...props}
      />
      {error && <p style={{ fontSize: 12, color: '#f87171', margin: 0 }}>{error}</p>}
      {hint && !error && <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>{hint}</p>}
    </div>
  );
};

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

export const Select: React.FC<SelectProps> = ({ label, error, options, className = '', id, ...props }) => {
  const inputId = id || label?.toLowerCase().replace(/\s/g, '-');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && (
        <label htmlFor={inputId} style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)' }}>
          {label}
          {props.required && <span style={{ color: 'var(--accent-purple)', marginLeft: 4 }}>*</span>}
        </label>
      )}
      <select
        id={inputId}
        className={`input ${error ? 'border-red-500' : ''} ${className}`}
        style={error ? { borderColor: '#f87171' } : undefined}
        {...props}
      >
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <p style={{ fontSize: 12, color: '#f87171', margin: 0 }}>{error}</p>}
    </div>
  );
};
