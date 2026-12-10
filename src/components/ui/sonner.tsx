import { Toaster as Sonner, type ToasterProps } from 'sonner';

/** Notifications éphémères (succès, erreurs d'API), stylées selon la charte ESCALE. */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-right"
      closeButton
      richColors={false}
      duration={5000}
      toastOptions={{
        classNames: {
          toast:
            'group !rounded-xl !border !border-border !bg-surface !text-foreground !shadow-lg !font-sans !text-[13px] !gap-3',
          description: '!text-muted-foreground',
          success: '[&_[data-icon]]:!text-success',
          error: '[&_[data-icon]]:!text-danger',
          warning: '[&_[data-icon]]:!text-warning',
          info: '[&_[data-icon]]:!text-info',
          closeButton: '!border-border !bg-surface !text-muted-foreground hover:!text-foreground',
        },
      }}
      {...props}
    />
  );
}
