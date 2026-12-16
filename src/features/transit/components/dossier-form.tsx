import * as React from 'react';
import { Link } from 'react-router';
import { Controller, useForm, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, CalendarDays, RefreshCw, Route, UserCheck } from 'lucide-react';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { DatePicker } from '@/components/forms/date-picker';
import { FormField } from '@/components/forms/form-field';
import { FormStepper } from '@/components/forms/form-stepper';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { ClientPicker } from '@/features/clients/components/client-picker';
import type { ClientSummary } from '@/features/clients/types';
import { userApi, userKeys } from '@/features/users/api';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { COUNTRIES } from '@/lib/countries';
import { applyFieldErrors } from '@/lib/forms';
import { DOSSIER_TYPE_LABELS, DOSSIER_TYPES, TRANSPORT_MODE_LABELS, TRANSPORT_MODES } from '../constants';
import {
  DOSSIER_FIELDS,
  dossierSchema,
  NONE,
  toDossierFormValues,
  type DossierFormValues,
} from '../dossier-schema';
import type { TransitDossier } from '../types';
import { ShippingLinePicker } from './shipping-line-picker';

type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string };

/** Liste déroulante liée au formulaire (Radix Select), avec les attributs d'accessibilité du champ. */
function SelectField({
  control,
  name,
  field,
  options,
  disabled,
}: {
  control: Control<DossierFormValues>;
  name: 'dossierType' | 'transportMode' | 'originCountry' | 'destinationCountry' | 'assignedUserId';
  field: ControlProps;
  options: readonly { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange } }) => (
        <Select value={value} onValueChange={onChange} disabled={disabled}>
          <SelectTrigger {...field}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  );
}

/** Date liée au formulaire, saisie avec le calendrier. */
function DateField({
  control,
  name,
  field,
}: {
  control: Control<DossierFormValues>;
  name: 'departureDate' | 'arrivalDate' | 'estimatedDeliveryDate' | 'actualDeliveryDate';
  field: ControlProps;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange } }) => <DatePicker {...field} value={value} onChange={onChange} />}
    />
  );
}

const COUNTRY_OPTIONS = [
  { value: NONE, label: 'Non renseigné' },
  ...COUNTRIES.map((c) => ({ value: c.code, label: c.name })),
];
const TYPE_OPTIONS = DOSSIER_TYPES.map((t) => ({ value: t, label: DOSSIER_TYPE_LABELS[t] }));
const MODE_OPTIONS = TRANSPORT_MODES.map((m) => ({ value: m, label: TRANSPORT_MODE_LABELS[m] }));

/**
 * Responsables proposés. Désigner un autre utilisateur exige TRANSIT_DOSSIER_ASSIGN (et USER_READ pour
 * lister les comptes) ; à la création, un agent peut se désigner lui-même. Le backend vérifie en plus que
 * l'utilisateur est actif et peut traiter des dossiers.
 */
function useLeadOptions(dossier: TransitDossier | undefined) {
  const { can } = useAuth();
  const me = useCurrentUser();
  const canAssign = can({ allOf: [Permissions.TRANSIT_DOSSIER_ASSIGN] });
  const canList = canAssign && can({ allOf: [Permissions.USER_READ] });
  const params = { enabled: true };
  const page = { size: 100, sort: { field: 'lastName', direction: 'asc' } } as const;
  const users = useQuery({
    queryKey: userKeys.list(params, page),
    queryFn: () => userApi.search(params, page),
    enabled: canList,
  });

  const options = new Map<string, string>([[NONE, 'Non désigné']]);
  if (canAssign || !dossier) options.set(me.id, `${me.firstName} ${me.lastName} (moi)`);
  if (dossier?.assignedUser) options.set(dossier.assignedUser.id, dossier.assignedUser.fullName);
  for (const user of users.data?.content ?? []) {
    if (!options.has(user.id)) options.set(user.id, `${user.firstName} ${user.lastName}`);
  }
  return {
    options: [...options].map(([value, label]) => ({ value, label })),
    // En modification, tout changement de responsable exige la permission d'affectation.
    locked: Boolean(dossier) && !canAssign,
    canAssign,
  };
}

/** Étapes du formulaire et champs qu'elles contiennent (validés avant de passer à la suivante). */
const STEPS = [
  {
    title: 'Client et nature du dossier',
    description: 'Client, objet et type',
    intro: 'Le numéro est attribué à la création ; le dossier démarre au statut Ouvert.',
    icon: <Building2 />,
    fields: ['client', 'subject', 'dossierType', 'transportMode', 'operationType', 'goodsDescription'],
  },
  {
    title: 'Acheminement',
    description: 'Pays, lieux et transporteur',
    intro: 'Itinéraire de la marchandise et transporteur.',
    icon: <Route />,
    fields: [
      'originCountry',
      'destinationCountry',
      'portOfLoading',
      'portOfDischarge',
      'shippingLine',
      'vesselName',
    ],
  },
  {
    title: 'Dates',
    description: 'Départ, arrivée et livraison',
    intro: 'Facultatives ; elles doivent rester cohérentes avec la date de départ.',
    icon: <CalendarDays />,
    fields: ['departureDate', 'arrivalDate', 'estimatedDeliveryDate', 'actualDeliveryDate'],
  },
  {
    title: 'Suivi',
    description: 'Responsable et notes',
    intro: 'Responsable du dossier et notes internes.',
    icon: <UserCheck />,
    fields: ['assignedUserId', 'notes'],
  },
] as const satisfies readonly { fields: readonly (keyof DossierFormValues)[] }[];
const LAST_STEP = STEPS.length - 1;

/** Étape contenant le champ (`clientId` est le nom API du champ `client`). */
function stepOf(field: string): number {
  const name = field === 'clientId' ? 'client' : field;
  const index = STEPS.findIndex((step) => (step.fields as readonly string[]).includes(name));
  return index === -1 ? 0 : index;
}

interface DossierFormProps {
  /** Absent : création. */
  dossier?: TransitDossier;
  /** Client présélectionné (création depuis la fiche d'un client). */
  initialClient?: ClientSummary | null;
  submitLabel: string;
  cancelTo: string;
  onSubmit: (values: DossierFormValues) => Promise<void>;
  /** Conflit de version : recharge le dossier (le formulaire est alors remonté). */
  onReload?: () => void;
}

/**
 * Formulaire de dossier (création et modification), en étapes. En création, chaque étape est validée avant
 * la suivante ; en modification, toutes les étapes sont accessibles et l'enregistrement est possible à tout moment.
 */
export function DossierForm({
  dossier,
  initialClient = null,
  submitLabel,
  cancelTo,
  onSubmit,
  onReload,
}: DossierFormProps) {
  const { can } = useAuth();
  const canPickClient = can({ allOf: [Permissions.CLIENT_READ] });
  const lead = useLeadOptions(dossier);
  const [formError, setFormError] = React.useState<ApiError | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<DossierFormValues>({
    resolver: zodResolver(dossierSchema),
    defaultValues: toDossierFormValues(dossier ?? null, initialClient),
  });

  const editing = Boolean(dossier);
  const [step, setStep] = React.useState(0);
  // Étape la plus avancée atteinte : les étapes jusqu'à celle-ci restent accessibles d'un clic.
  const [reached, setReached] = React.useState(editing ? LAST_STEP : 0);
  const goTo = (index: number) => {
    setStep(index);
    setReached((current) => Math.max(current, index));
  };
  const invalidSteps = new Set(Object.keys(errors).map(stepOf));

  const next = async () => {
    if (await trigger([...STEPS[step].fields], { shouldFocus: true })) goTo(Math.min(step + 1, LAST_STEP));
  };

  const submit = handleSubmit(
    async (values) => {
      setFormError(null);
      try {
        await onSubmit(values);
      } catch (error) {
        const apiError = toApiError(error);
        const clientError = apiError.fieldErrorMap.clientId;
        if (clientError) setError('client', { message: clientError });
        if (apiError.code === ErrorCodes.CLIENT_INACTIVE) {
          setError('client', { message: apiError.message }, { shouldFocus: true });
          setStep(0);
        } else if (applyFieldErrors(apiError, setError, DOSSIER_FIELDS) || clientError) {
          setStep(Math.min(...Object.keys(apiError.fieldErrorMap).map(stepOf)));
        } else {
          setFormError(apiError);
        }
      }
    },
    // Ramène sur la première étape à corriger.
    (invalid) => setStep(Math.min(...Object.keys(invalid).map(stepOf))),
  );

  const conflict = formError?.code === ErrorCodes.CONCURRENT_MODIFICATION;
  const current = STEPS[step];

  return (
    <form
      onSubmit={(event) => {
        // En création, « Entrée » avant la dernière étape passe à l'étape suivante.
        if (!editing && step < LAST_STEP) {
          event.preventDefault();
          void next();
        } else {
          void submit(event);
        }
      }}
      noValidate
      className="space-y-6"
    >
      {formError && (
        <InlineAlert tone={conflict ? 'warning' : 'danger'}>
          {formError.message}
          {conflict && onReload && (
            <Button variant="link" className="ml-2 text-[13px]" onClick={onReload}>
              <RefreshCw />
              Recharger le dossier
            </Button>
          )}
        </InlineAlert>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-border bg-brand-50/60 px-5 py-5 sm:px-8">
          <FormStepper
            steps={STEPS}
            current={step}
            reachable={reached}
            invalid={invalidSteps}
            onSelect={goTo}
          />
        </div>

        <section
          key={step}
          aria-labelledby="dossier-step-title"
          className="animate-slide-up px-5 py-6 sm:px-8"
        >
          <header className="mb-6 flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-primary [&_svg]:size-5">
              {current.icon}
            </span>
            <div>
              <h2 id="dossier-step-title" className="text-base font-semibold tracking-tight">
                {current.title}
              </h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {step === 0 && editing ? 'Le numéro du dossier est définitif.' : current.intro}
              </p>
            </div>
          </header>

          <div className="grid gap-5 sm:grid-cols-2">
            {step === 0 && (
              <>
                <FormField
                  label="Client"
                  required
                  error={errors.client?.message}
                  className="sm:col-span-2"
                  hint={canPickClient ? 'Seuls les clients actifs peuvent recevoir un dossier.' : undefined}
                >
                  {(field) => (
                    <Controller
                      control={control}
                      name="client"
                      render={({ field: { value, onChange } }) => (
                        <ClientPicker
                          {...field}
                          value={value}
                          onChange={onChange}
                          disabled={!canPickClient}
                        />
                      )}
                    />
                  )}
                </FormField>
                <FormField label="Objet" required error={errors.subject?.message} className="sm:col-span-2">
                  {(field) => (
                    <Input
                      {...field}
                      {...register('subject')}
                      autoComplete="off"
                      placeholder="Ex. Importation de matériel agricole"
                    />
                  )}
                </FormField>
                <FormField label="Type de dossier" required error={errors.dossierType?.message}>
                  {(field) => (
                    <SelectField control={control} name="dossierType" field={field} options={TYPE_OPTIONS} />
                  )}
                </FormField>
                <FormField label="Mode de transport" required error={errors.transportMode?.message}>
                  {(field) => (
                    <SelectField
                      control={control}
                      name="transportMode"
                      field={field}
                      options={MODE_OPTIONS}
                    />
                  )}
                </FormField>
                <FormField
                  label="Nature de l'opération"
                  error={errors.operationType?.message}
                  hint="Ex. mise à la consommation."
                  className="sm:col-span-2"
                >
                  {(field) => <Input {...field} {...register('operationType')} autoComplete="off" />}
                </FormField>
                <FormField
                  label="Description des marchandises"
                  error={errors.goodsDescription?.message}
                  className="sm:col-span-2"
                >
                  {(field) => <Textarea {...field} {...register('goodsDescription')} rows={3} />}
                </FormField>
              </>
            )}
            {step === 1 && (
              <>
                <FormField label="Pays d'origine" error={errors.originCountry?.message}>
                  {(field) => (
                    <SelectField
                      control={control}
                      name="originCountry"
                      field={field}
                      options={COUNTRY_OPTIONS}
                    />
                  )}
                </FormField>
                <FormField label="Pays de destination" error={errors.destinationCountry?.message}>
                  {(field) => (
                    <SelectField
                      control={control}
                      name="destinationCountry"
                      field={field}
                      options={COUNTRY_OPTIONS}
                    />
                  )}
                </FormField>
                <FormField
                  label="Lieu de chargement"
                  error={errors.portOfLoading?.message}
                  hint="Port, aéroport ou ville."
                >
                  {(field) => <Input {...field} {...register('portOfLoading')} autoComplete="off" />}
                </FormField>
                <FormField
                  label="Lieu de déchargement"
                  error={errors.portOfDischarge?.message}
                  hint="Port, aéroport ou ville."
                >
                  {(field) => <Input {...field} {...register('portOfDischarge')} autoComplete="off" />}
                </FormField>
                <FormField label="Compagnie maritime" error={errors.shippingLine?.message}>
                  {(field) => (
                    <Controller
                      control={control}
                      name="shippingLine"
                      render={({ field: { value, onChange } }) => (
                        <ShippingLinePicker {...field} value={value} onChange={onChange} />
                      )}
                    />
                  )}
                </FormField>
                <FormField label="Navire ou vol" error={errors.vesselName?.message}>
                  {(field) => <Input {...field} {...register('vesselName')} autoComplete="off" />}
                </FormField>
              </>
            )}
            {step === 2 && (
              <>
                <FormField label="Départ" error={errors.departureDate?.message}>
                  {(field) => <DateField control={control} name="departureDate" field={field} />}
                </FormField>
                <FormField label="Arrivée" error={errors.arrivalDate?.message}>
                  {(field) => <DateField control={control} name="arrivalDate" field={field} />}
                </FormField>
                <FormField label="Livraison prévue" error={errors.estimatedDeliveryDate?.message}>
                  {(field) => <DateField control={control} name="estimatedDeliveryDate" field={field} />}
                </FormField>
                {dossier && (
                  <FormField label="Livraison effective" error={errors.actualDeliveryDate?.message}>
                    {(field) => <DateField control={control} name="actualDeliveryDate" field={field} />}
                  </FormField>
                )}
              </>
            )}
            {step === 3 && (
              <>
                <FormField
                  label="Responsable principal"
                  error={errors.assignedUserId?.message}
                  hint={
                    lead.locked
                      ? "Changer de responsable exige la permission d'affectation."
                      : !lead.canAssign
                        ? 'Vous pouvez vous désigner vous-même.'
                        : 'Utilisateur actif pouvant traiter des dossiers.'
                  }
                >
                  {(field) => (
                    <SelectField
                      control={control}
                      name="assignedUserId"
                      field={field}
                      options={lead.options}
                      disabled={lead.locked}
                    />
                  )}
                </FormField>
                <FormField
                  label="Notes internes"
                  error={errors.notes?.message}
                  className="sm:col-span-2"
                  hint="4 000 caractères maximum."
                >
                  {(field) => <Textarea {...field} {...register('notes')} rows={4} />}
                </FormField>
              </>
            )}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-4 sm:px-8">
          <Button asChild variant="ghost">
            <Link to={cancelTo}>Annuler</Link>
          </Button>
          {step > 0 && (
            <Button variant="outline" onClick={() => setStep(step - 1)} disabled={isSubmitting}>
              Précédent
            </Button>
          )}
          {step < LAST_STEP && (
            <Button variant={editing ? 'outline' : 'primary'} onClick={() => void next()}>
              Suivant
              <ArrowRight />
            </Button>
          )}
          {(editing || step === LAST_STEP) && (
            <Button type="submit" loading={isSubmitting}>
              {submitLabel}
            </Button>
          )}
        </div>
      </Card>
    </form>
  );
}
