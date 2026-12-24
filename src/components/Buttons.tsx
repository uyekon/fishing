import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: 'primary' | 'quiet' | 'outline';
};

export function ActionButton({ children, variant = 'quiet', className = '', ...props }: ButtonProps) {
  return <button className={`action-button action-button--${variant} ${className}`} {...props}>{children}</button>;
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  label: string;
  icon: ReactNode;
};

export function IconButton({ label, icon, className = '', ...props }: IconButtonProps) {
  return <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{icon}</button>;
}
