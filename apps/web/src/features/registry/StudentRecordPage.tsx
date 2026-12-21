import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  CarFront,
  FileText,
  HeartPulse,
  House,
  IdCard,
  Lock,
  Plus,
  Save,
  Scale,
  ShieldCheck,
  Trash2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  consentPurposeLabels,
  consentTextVersion,
  documentTypeLabels,
  healthCategoryLabels,
  healthOriginLabels,
  kinshipLabels,
  restrictionTypeLabels,
  studentRecordInputSchema,
  ufs,
  type GuardianInput,
  type StudentRecordInput,
} from '@semear/contracts';
import { Button, Checkbox, IconButton, LoadingRegion, Modal, RadioGroup, Select, Skeleton, Switch, TextArea, TextField, buttonClass, cx, initials, useToast } from '@semear/ui';
import { api, qk, type StudentRecord } from '../../lib/api';
import { useDocumentTitle } from '../../lib/hooks';
import { compressPhoto } from '../../lib/photo';
import { PageHeader, QueryError } from '../../components/Page';
import s from './StudentRecord.module.css';

type Doc = StudentRecordInput['documents'][number]['type'];
type Purpose = StudentRecordInput['consents'][number]['purpose'];
const options = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((id) => ({ id, label: labels[id] }));
const uid = () => crypto.randomUUID();
const newGuardian = (primary: boolean): GuardianInput => ({ id: uid(), name: '', kinship: 'mae', mobile: '', email: '', cpf: '', portalAccess: false, canPickUp: true, primary });
const blank = (): StudentRecordInput => ({
  id: null,
  rowVersion: 0,
  name: '',
  socialName: '',
  birthDate: '',
  registration: '',
  classId: '',
  photo: null,
  guardians: [newGuardian(true)],
  pickups: [],
  address: { cep: '', street: '', number: '', complement: '', district: '', city: '', uf: '' },
  documents: [],
  health: [],
  consents: [],
  restrictions: [],
});

/** Seções da ficha, na ordem do formulário; `fields` liga os erros da validação a cada seção. */
const SECTIONS = [
  { id: 'identificacao', title: 'Identificação', icon: IdCard, fields: ['name', 'socialName', 'birthDate', 'registration', 'classId', 'photo'] },
  { id: 'responsaveis', title: 'Responsáveis', icon: Users, fields: ['guardians'] },
  { id: 'busca', title: 'Quem mais pode buscar', icon: CarFront, fields: ['pickups'] },
  { id: 'endereco', title: 'Endereço', icon: House, fields: ['address'] },
  { id: 'documentos', title: 'Documentos', icon: FileText, fields: ['documents'] },
  { id: 'saude', title: 'Saúde e cuidados', icon: HeartPulse, fields: ['health'] },
  { id: 'autorizacoes', title: 'Autorizações da família', icon: ShieldCheck, fields: ['consents'] },
  { id: 'restricoes', title: 'Restrições judiciais', icon: Scale, fields: ['restrictions'] },
] as const satisfies readonly { id: string; title: string; icon: LucideIcon; fields: readonly string[] }[];
type SectionId = (typeof SECTIONS)[number]['id'];
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function sectionStatus(id: SectionId, f: StudentRecordInput): { text: string; done: boolean } {
  switch (id) {
    case 'identificacao':
      return f.name && f.birthDate && f.registration && f.classId ? { text: 'Completo', done: true } : { text: 'Falta preencher', done: false };
    case 'responsaveis':
      return f.guardians.some((g) => g.mobile || g.email) ? { text: plural(f.guardians.length, 'responsável', 'responsáveis'), done: true } : { text: 'Falta um contato', done: false };
    case 'busca':
      return { text: f.pickups.length ? plural(f.pickups.length, 'pessoa', 'pessoas') : 'Só os responsáveis', done: true };
    case 'endereco':
      return f.address.street ? { text: 'Completo', done: true } : { text: 'Falta preencher', done: false };
    case 'documentos':
      return f.documents.some((d) => d.type === 'certidao_nascimento') ? { text: plural(f.documents.length, 'documento', 'documentos'), done: true } : { text: 'Falta a certidão', done: false };
    case 'saude':
      return { text: f.health.length ? plural(f.health.length, 'registro', 'registros') : 'Nada registrado', done: true };
    case 'autorizacoes':
      return { text: `${f.consents.length} de 3 autorizadas`, done: true };
    case 'restricoes':
      return { text: f.restrictions.length ? plural(f.restrictions.length, 'restrição', 'restrições') : 'Nenhuma', done: true };
  }
}

export function StudentRecordPage() {
  const { alunoId } = useParams();
  const record = useQuery({ queryKey: qk.studentRecord(alunoId ?? ''), queryFn: () => api.getStudentRecord(alunoId!), enabled: !!alunoId });
  const classes = useQuery({ queryKey: qk.classes, queryFn: api.listClasses });
  useDocumentTitle(alunoId ? (record.data?.name ?? 'Ficha do aluno') : 'Nova ficha de aluno');
  const error = record.error ?? classes.error;
  if (error) return <QueryError error={error} onRetry={() => void (record.refetch(), classes.refetch())} />;
  if ((alunoId && !record.data) || !classes.data)
    return (
      <LoadingRegion label="Carregando a ficha">
        <Skeleton height={64} />
        <Skeleton height={420} />
      </LoadingRegion>
    );
  return <RecordForm key={alunoId ?? 'novo'} initial={record.data ?? null} classOptions={classes.data.map((c) => ({ id: c.group.id, label: c.group.name }))} />;
}

function RecordForm({ initial, classOptions }: { initial: StudentRecord | null; classOptions: { id: string; label: string }[] }) {
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState<StudentRecordInput>(() => (initial ? strip(initial) : blank()));
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  const update = (fn: (f: StudentRecordInput) => StudentRecordInput) => {
    setForm(fn);
    setDirty(true);
  };
  const set = <K extends keyof StudentRecordInput>(k: K, v: StudentRecordInput[K]) => update((f) => ({ ...f, [k]: v }));
  const err = (...path: (string | number)[]) => errors[path.join('.')];
  const listOps = <K extends 'guardians' | 'pickups' | 'health' | 'restrictions' | 'documents'>(k: K) => ({
    patch: (i: number, v: Partial<StudentRecordInput[K][number]>) => update((f) => ({ ...f, [k]: f[k].map((x, j) => (j === i ? { ...x, ...v } : x)) })),
    remove: (i: number) => update((f) => ({ ...f, [k]: f[k].filter((_, j) => j !== i) })),
    add: (v: StudentRecordInput[K][number]) => update((f) => ({ ...f, [k]: [...f[k], v] })),
  });
  const guardians = listOps('guardians');
  const pickups = listOps('pickups');
  const docs = listOps('documents');
  const health = listOps('health');
  const restrictions = listOps('restrictions');
  const consentOf = (p: Purpose) => form.consents.find((c) => c.purpose === p);
  const setConsent = (p: Purpose, guardianId: string | null) =>
    update((f) => ({
      ...f,
      consents: guardianId === null ? f.consents.filter((c) => c.purpose !== p) : [...f.consents.filter((c) => c.purpose !== p), { purpose: p, guardianId, version: consentTextVersion }],
      // Sem autorização de foto, a foto sai da ficha.
      photo: p === 'foto_do_aluno' && guardianId === null ? null : f.photo,
    }));
  const guardianOptions = form.guardians.map((g, i) => ({ id: g.id, label: g.name || `Responsável ${i + 1}` }));
  const photoUrl = form.photo ? (photo?.url ?? saved?.photoUrl ?? null) : null;

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  // Ficha nova: vai para o endereço da ficha só depois que o estado "salvo" já valeu (senão o aviso de saída bloquearia).
  useEffect(() => {
    if (createdId && !dirty) navigate(`/cadastros/alunos/${createdId}`, { replace: true });
  }, [createdId, dirty, navigate]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = useMutation({
    mutationFn: (input: StudentRecordInput) => api.saveStudentRecord(input, photo?.blob),
    onSuccess: (r) => {
      setDirty(false);
      setSaved(r);
      setForm(strip(r));
      setPhoto(null);
      for (const key of [qk.studentRecords, qk.student(r.id), ['students'], qk.classes]) void qc.invalidateQueries({ queryKey: key });
      qc.setQueryData(qk.studentRecord(r.id), r);
      toast.show({ tone: 'success', title: 'Ficha salva', description: r.name });
      if (!initial) setCreatedId(r.id);
    },
    onError: (e) => setErrors({ form: e.message }),
  });

  const submit = () => {
    const parsed = studentRecordInputSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues) next[i.path.join('.')] ??= i.message;
      setErrors(next);
      const first = SECTIONS.find((sec) => sectionErrors(sec.fields, next) > 0);
      if (first) document.getElementById(`sec-${first.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const blob = await compressPhoto(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
      set('photo', { type: 'image/webp', size: blob.size });
      setPhotoMsg(`Foto reduzida para ${Math.ceil(blob.size / 1024)} KB`);
    } catch (e) {
      setPhotoMsg(e instanceof Error ? e.message : 'Não foi possível usar a foto');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const title = initial ? form.socialName || initial.name : 'Nova ficha de aluno';
  const errorCount = Object.keys(errors).filter((k) => k !== 'form').length;

  return (
    <>
      <PageHeader
        title={title}
        crumbs={[{ label: 'Cadastros', to: '/cadastros' }, { label: initial ? initial.name : 'Nova ficha' }]}
        hideTitle // a carteirinha ao lado já mostra o nome
      />
      <div className={s.layout}>
        <aside className={s.side}>
          <div className={s.idCard}>
            <div className={s.photoFrame}>
              {photoUrl ? <img src={photoUrl} alt={`Foto de ${form.name || 'aluno'}`} /> : <span aria-hidden>{form.name ? initials(form.name) : <Camera size={28} />}</span>}
            </div>
            <div className={s.idText}>
              <strong>{form.socialName || form.name || 'Aluno sem nome'}</strong>
              <span>{classOptions.find((c) => c.id === form.classId)?.label ?? 'Turma a definir'}</span>
              {form.registration && <span>Matrícula {form.registration}</span>}
            </div>
            <div className={s.photoActions}>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void pickPhoto(e.target.files?.[0])} />
              <Button size="sm" variant="secondary" icon={<Camera size={16} />} isDisabled={!consentOf('foto_do_aluno')} onPress={() => fileRef.current?.click()}>
                {form.photo ? 'Trocar foto' : 'Escolher foto'}
              </Button>
              {form.photo && (
                <Button size="sm" variant="ghost" onPress={() => (set('photo', null), setPhoto(null), setPhotoMsg(null))}>
                  Tirar foto
                </Button>
              )}
            </div>
            <p className={cx(s.photoNote, err('photo') && s.photoError)} aria-live="polite">
              {err('photo') ?? photoMsg ?? (consentOf('foto_do_aluno') ? 'Reduzida no aparelho para até 300 KB, sem dados de localização.' : 'A foto depende da autorização da família.')}
            </p>
          </div>
          <nav aria-label="Seções da ficha" className={s.index}>
            <ol>
              {SECTIONS.map((sec) => {
                const st = sectionStatus(sec.id, form);
                const bad = sectionErrors(sec.fields, errors);
                return (
                  <li key={sec.id}>
                    <a href={`#sec-${sec.id}`} className={s.indexLink}>
                      <sec.icon aria-hidden size={18} />
                      <span className={s.indexTitle}>{sec.title}</span>
                      <span className={cx(s.indexStatus, bad ? s.bad : !st.done && s.todo)}>{bad ? plural(bad, 'campo a corrigir', 'campos a corrigir') : st.text}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>
        </aside>

        <form
          className={s.sheet}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Section id="identificacao" icon={IdCard} title="Identificação">
            <div className={cx(s.grid, s.idGrid)}>
              <TextField label="Nome completo" isRequired value={form.name} onChange={(v) => set('name', v)} error={err('name')} autoComplete="off" />
              <TextField label="Data de nascimento" type="date" isRequired value={form.birthDate} onChange={(v) => set('birthDate', v)} error={err('birthDate')} />
              <TextField label="Matrícula" isRequired value={form.registration} onChange={(v) => set('registration', v)} error={err('registration')} autoComplete="off" />
              <Select
                label="Turma"
                isRequired
                isDisabled={!!initial} // troca de turma fica para outra tela da secretaria
                options={classOptions}
                value={form.classId || null}
                onChange={(v) => set('classId', v)}
                error={err('classId')}
              />
            </div>
          </Section>

          <Section id="responsaveis" icon={Users} title="Responsáveis" locked hint="Telefone, e-mail e CPF ficam cifrados. O portal da família só abre para quem tem e-mail e recebe o convite." error={err('guardians')}>
            {form.guardians.map((g, i) => (
              <fieldset key={g.id} className={s.item}>
                <legend className={s.itemHead}>
                  <span>{g.name || `Responsável ${i + 1}`}</span>
                  {g.primary && <span className={s.tag}>Contato principal</span>}
                </legend>
                {form.guardians.length > 1 && <IconButton className={s.remove} label={`Remover ${g.name || `responsável ${i + 1}`}`} icon={<Trash2 size={18} />} onPress={() => guardians.remove(i)} />}
                <div className={cx(s.grid, s.guardGrid)}>
                  <TextField label="Nome completo" isRequired value={g.name} onChange={(v) => guardians.patch(i, { name: v })} error={err('guardians', i, 'name')} autoComplete="off" />
                  <Select label="Parentesco" options={options(kinshipLabels)} value={g.kinship} onChange={(v) => guardians.patch(i, { kinship: v })} error={err('guardians', i, 'kinship')} />
                  <TextField label="CPF" inputMode="numeric" maxLength={14} value={g.cpf} onChange={(v) => guardians.patch(i, { cpf: v })} error={err('guardians', i, 'cpf')} autoComplete="off" />
                  <TextField label="Celular" type="tel" inputMode="tel" maxLength={16} placeholder="(85) 99999-0000" value={g.mobile} onChange={(v) => guardians.patch(i, { mobile: v })} error={err('guardians', i, 'mobile')} autoComplete="off" />
                  <TextField className={s.wide} label="E-mail" type="email" value={g.email} onChange={(v) => guardians.patch(i, { email: v })} error={err('guardians', i, 'email')} autoComplete="off" />
                </div>
                <div className={s.switches}>
                  <Switch isSelected={g.portalAccess} onChange={(v) => guardians.patch(i, { portalAccess: v })}>
                    Acessa o portal da família
                  </Switch>
                  <Switch isSelected={g.canPickUp} onChange={(v) => guardians.patch(i, { canPickUp: v })}>
                    Pode buscar a criança
                  </Switch>
                  <Checkbox isSelected={g.primary} onChange={(v) => v && update((f) => ({ ...f, guardians: f.guardians.map((x, j) => ({ ...x, primary: j === i })) }))}>
                    Contato principal
                  </Checkbox>
                </div>
              </fieldset>
            ))}
            {form.guardians.length < 6 && (
              <Button variant="secondary" icon={<Plus size={18} />} onPress={() => guardians.add(newGuardian(false))}>
                Adicionar responsável
              </Button>
            )}
          </Section>

          <Section id="busca" icon={CarFront} title="Quem mais pode buscar" locked hint="Pessoas que não são responsáveis, como avós, vizinhos ou o motorista da van. Documento e telefone ficam cifrados.">
            {form.pickups.length === 0 && <p className={s.empty}>Só os responsáveis marcados com “Pode buscar a criança”.</p>}
            {form.pickups.map((p, i) => (
              <fieldset key={p.id} className={s.item}>
                <legend className={s.itemHead}>
                  <span>{p.name || `Pessoa ${i + 1}`}</span>
                </legend>
                <IconButton className={s.remove} label={`Remover ${p.name || `pessoa ${i + 1}`}`} icon={<Trash2 size={18} />} onPress={() => pickups.remove(i)} />
                <div className={s.grid}>
                  <TextField className={s.span2} label="Nome completo" isRequired value={p.name} onChange={(v) => pickups.patch(i, { name: v })} error={err('pickups', i, 'name')} autoComplete="off" />
                  <TextField label="Quem é" placeholder="Avó, vizinha, motorista da van" isRequired value={p.kinship} onChange={(v) => pickups.patch(i, { kinship: v })} error={err('pickups', i, 'kinship')} />
                  <TextField label="Documento (RG ou CPF)" value={p.document} onChange={(v) => pickups.patch(i, { document: v })} error={err('pickups', i, 'document')} autoComplete="off" />
                  <TextField label="Telefone" type="tel" inputMode="tel" maxLength={16} value={p.phone} onChange={(v) => pickups.patch(i, { phone: v })} error={err('pickups', i, 'phone')} autoComplete="off" />
                  <TextField label="Autorizado até" type="date" description="Em branco: sem data para acabar." value={p.validUntil} onChange={(v) => pickups.patch(i, { validUntil: v })} error={err('pickups', i, 'validUntil')} />
                </div>
              </fieldset>
            ))}
            {form.pickups.length < 10 && (
              <Button variant="secondary" icon={<Plus size={18} />} onPress={() => pickups.add({ id: uid(), name: '', kinship: '', document: '', phone: '', validUntil: '' })}>
                Adicionar pessoa
              </Button>
            )}
          </Section>

          <Section id="endereco" icon={House} title="Endereço" locked hint="Todo o endereço fica cifrado, menos o estado.">
            <div className={cx(s.grid, s.addrGrid)}>
              <TextField label="CEP" inputMode="numeric" maxLength={9} value={form.address.cep} onChange={(v) => set('address', { ...form.address, cep: v })} error={err('address', 'cep')} autoComplete="off" />
              <TextField className={s.span2} label="Rua, avenida ou travessa" value={form.address.street} onChange={(v) => set('address', { ...form.address, street: v })} error={err('address', 'street')} autoComplete="off" />
              <TextField label="Número" value={form.address.number} onChange={(v) => set('address', { ...form.address, number: v })} error={err('address', 'number')} autoComplete="off" />
              <TextField label="Complemento" value={form.address.complement} onChange={(v) => set('address', { ...form.address, complement: v })} error={err('address', 'complement')} autoComplete="off" />
              <TextField label="Bairro" value={form.address.district} onChange={(v) => set('address', { ...form.address, district: v })} error={err('address', 'district')} autoComplete="off" />
              <TextField label="Cidade" value={form.address.city} onChange={(v) => set('address', { ...form.address, city: v })} error={err('address', 'city')} autoComplete="off" />
              <Select label="Estado" options={ufs.map((u) => ({ id: u, label: u }))} value={form.address.uf || null} onChange={(v) => set('address', { ...form.address, uf: v })} error={err('address', 'uf')} />
            </div>
          </Section>

          <Section id="documentos" icon={FileText} title="Documentos do aluno" locked hint="Os números ficam cifrados. O banco recusa o mesmo documento em duas fichas.">
            {form.documents.length === 0 && <p className={s.empty}>Nenhum documento. A certidão de nascimento completa a ficha.</p>}
            {form.documents.map((d, i) => (
              <div key={i} className={s.docRow}>
                <Select label="Documento" options={options(documentTypeLabels)} value={d.type} onChange={(v) => docs.patch(i, { type: v })} error={err('documents', i, 'type')} />
                <TextField label="Número" value={d.number} onChange={(v) => docs.patch(i, { number: v })} error={err('documents', i, 'number')} autoComplete="off" />
                <IconButton label={`Remover ${documentTypeLabels[d.type]}`} icon={<Trash2 size={18} />} onPress={() => docs.remove(i)} />
              </div>
            ))}
            {form.documents.length < 5 && (
              <Button
                variant="secondary"
                icon={<Plus size={18} />}
                onPress={() => docs.add({ type: (Object.keys(documentTypeLabels) as Doc[]).find((t) => !form.documents.some((d) => d.type === t))!, number: '' })}
              >
                Adicionar documento
              </Button>
            )}
          </Section>

          <Section id="saude" icon={HeartPulse} title="Saúde e cuidados" locked hint="Dado sensível. A equipe vê só o aviso “Atenção à saúde”; o detalhe fica aqui e no perfil, para quem tem permissão. O que registrar: a validar com a escola.">
            {form.health.length === 0 && <p className={s.empty}>Nada registrado.</p>}
            {form.health.map((h, i) => (
              <fieldset key={h.id} className={s.item}>
                <legend className={s.itemHead}>
                  <span>{healthCategoryLabels[h.category]}</span>
                </legend>
                <IconButton className={s.remove} label={`Remover registro de ${healthCategoryLabels[h.category].toLowerCase()}`} icon={<Trash2 size={18} />} onPress={() => health.remove(i)} />
                <div className={s.grid}>
                  <Select label="Tipo" options={options(healthCategoryLabels)} value={h.category} onChange={(v) => health.patch(i, { category: v })} error={err('health', i, 'category')} />
                  <RadioGroup label="Origem da informação" options={options(healthOriginLabels)} value={h.origin} onChange={(v) => health.patch(i, { origin: v as typeof h.origin })} />
                  <TextField className={s.span2} label="Descrição" placeholder="Ex.: alergia a amendoim" isRequired value={h.description} onChange={(v) => health.patch(i, { description: v })} error={err('health', i, 'description')} />
                  <TextArea className={s.span2} label="O que a equipe deve fazer" rows={2} maxLength={300} value={h.care} onChange={(v) => health.patch(i, { care: v })} error={err('health', i, 'care')} />
                </div>
              </fieldset>
            ))}
            {form.health.length < 10 && (
              <Button variant="secondary" icon={<Plus size={18} />} onPress={() => health.add({ id: uid(), category: 'alergia', description: '', care: '', origin: 'informado_pela_familia' })}>
                Adicionar registro de saúde
              </Button>
            )}
          </Section>

          <Section id="autorizacoes" icon={ShieldCheck} title="Autorizações da família" hint="Cada autorização guarda quem autorizou, quando e a versão do texto apresentado (texto definitivo a validar com o jurídico).">
            <ul className={s.consents}>
              {(Object.keys(consentPurposeLabels) as Purpose[]).map((p) => {
                const c = consentOf(p);
                const i = form.consents.findIndex((x) => x.purpose === p);
                return (
                  <li key={p} className={s.consent}>
                    <Switch isSelected={!!c} onChange={(on) => setConsent(p, on ? (form.guardians.find((g) => g.primary) ?? form.guardians[0])!.id : null)}>
                      {consentPurposeLabels[p]}
                    </Switch>
                    {c && (
                      <Select
                        label={`Quem autorizou: ${consentPurposeLabels[p].toLowerCase()}`}
                        hideLabel
                        options={guardianOptions}
                        value={c.guardianId}
                        onChange={(v) => setConsent(p, v)}
                        error={err('consents', i, 'guardianId')}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section id="restricoes" icon={Scale} title="Restrições judiciais" locked hint="Registre só o que a escola recebeu por escrito. A descrição fica cifrada e o acesso é registrado.">
            {form.restrictions.length === 0 && <p className={s.empty}>Nenhuma restrição.</p>}
            {form.restrictions.map((r, i) => (
              <fieldset key={r.id} className={s.item}>
                <legend className={s.itemHead}>
                  <span>{restrictionTypeLabels[r.type]}</span>
                </legend>
                <IconButton className={s.remove} label={`Remover restrição: ${restrictionTypeLabels[r.type].toLowerCase()}`} icon={<Trash2 size={18} />} onPress={() => restrictions.remove(i)} />
                <div className={s.grid}>
                  <Select label="Tipo" options={options(restrictionTypeLabels)} value={r.type} onChange={(v) => restrictions.patch(i, { type: v })} error={err('restrictions', i, 'type')} />
                  <Select
                    label="Quem"
                    options={[{ id: 'outra', label: 'Pessoa fora da ficha (descreva)' }, ...guardianOptions]}
                    value={r.guardianId || 'outra'}
                    onChange={(v) => restrictions.patch(i, { guardianId: v === 'outra' ? '' : v })}
                    error={err('restrictions', i, 'guardianId')}
                  />
                  <TextField label="Vale desde" type="date" isRequired value={r.since} onChange={(v) => restrictions.patch(i, { since: v })} error={err('restrictions', i, 'since')} />
                  <TextField label="Vale até" type="date" description="Em branco: sem data para acabar." value={r.until} onChange={(v) => restrictions.patch(i, { until: v })} error={err('restrictions', i, 'until')} />
                  <TextArea className={s.span2} label="Descrição" rows={2} maxLength={300} value={r.description} onChange={(v) => restrictions.patch(i, { description: v })} error={err('restrictions', i, 'description')} />
                </div>
              </fieldset>
            ))}
            {form.restrictions.length < 10 && (
              <Button
                variant="secondary"
                icon={<Plus size={18} />}
                onPress={() => restrictions.add({ id: uid(), type: 'proibido_buscar', guardianId: '', since: new Date().toISOString().slice(0, 10), until: '', description: '' })}
              >
                Adicionar restrição
              </Button>
            )}
          </Section>

          <div className={s.saveBar}>
            <p className={cx(s.saveState, (errorCount > 0 || errors.form) && s.bad)} role="status">
              {errors.form ?? (errorCount > 0 ? `${plural(errorCount, 'campo precisa', 'campos precisam')} de correção` : dirty ? 'Alterações ainda não salvas' : saved ? 'Tudo salvo' : 'Ficha nova, ainda não salva')}
            </p>
            <Link to="/cadastros" className={buttonClass('secondary', 'md')}>
              Voltar à lista
            </Link>
            <Button type="submit" icon={<Save size={18} />} isPending={save.isPending}>
              Salvar ficha
            </Button>
          </div>
        </form>
      </div>

      <Modal
        isOpen={blocker.state === 'blocked'}
        onOpenChange={(o) => !o && blocker.reset?.()}
        title="Sair sem salvar?"
        description="As alterações desta ficha ainda não foram salvas."
        role="alertdialog"
        footer={
          <>
            <Button variant="secondary" onPress={() => blocker.reset?.()}>
              Continuar editando
            </Button>
            <Button variant="danger" onPress={() => blocker.proceed?.()}>
              Sair sem salvar
            </Button>
          </>
        }
      >
        <p className={s.empty}>Se sair agora, o que foi preenchido desde o último salvamento se perde.</p>
      </Modal>
    </>
  );
}

function Section({ id, icon: Icon, title, hint, locked, error, children }: { id: SectionId; icon: LucideIcon; title: string; hint?: string; locked?: boolean; error?: string; children: ReactNode }) {
  return (
    <section id={`sec-${id}`} className={s.section} aria-labelledby={`sec-${id}-t`}>
      <header className={s.sectionHead}>
        <span className={s.sectionIcon} aria-hidden>
          <Icon size={20} />
        </span>
        <h2 id={`sec-${id}-t`}>{title}</h2>
        {locked && (
          <span className={s.lock}>
            <Lock aria-hidden size={14} />
            Guardado cifrado
          </span>
        )}
      </header>
      {hint && <p className={s.hint}>{hint}</p>}
      {error && (
        <p className={s.sectionError} role="alert">
          {error}
        </p>
      )}
      {children}
    </section>
  );
}

const sectionErrors = (fields: readonly string[], errors: Record<string, string>) =>
  Object.keys(errors).filter((k) => fields.some((f) => k === f || k.startsWith(`${f}.`))).length;

/** Campos que só o servidor devolve não entram no formulário. */
function strip({ photoUrl: _u, updatedAt: _a, updatedByName: _b, ...input }: StudentRecord): StudentRecordInput {
  return { ...input, id: input.id };
}
