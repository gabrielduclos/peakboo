import {useEffect, useId, useRef, useState} from "react";
import {Ellipsis, LoaderCircle, ShieldMinus, ShieldPlus, UserMinus} from "lucide-react";
import {displayName} from "../../../shared/display-name.mjs";
import {Avatar, Button, Modal} from "../../components";
import {request} from "../../api";
import {AnchoredMenu} from "../../AnchoredMenu";

type Person = {id: string; name: string; image?: string | null};
type Member = Person & {role: "owner" | "moderator" | "member"};
type Action = {type: "remove" | "allow"; person: Person};

export function GroupMembersDialog({roomId, name, userId, owner, lang, revision, onClose, onProfile, onInvite, onChanged, errorText}: {
  roomId: string; name: string; userId: string; owner: boolean; lang: "pt" | "en"; revision: number;
  onClose: () => void; onProfile: (p: Person) => void; onInvite: () => void; onChanged: () => void;
  errorText: (e: unknown) => string;
}) {
  const pt = lang === "pt";
  const base = "/api/rooms/" + encodeURIComponent(roomId);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [removed, setRemoved] = useState<Person[]>([]);
  const [confirmation, setConfirmation] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionsFor, setActionsFor] = useState<string | null>(null);
  const actionsId = useId();
  const actionsAnchor = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirmation) cancelRef.current?.focus();
  }, [confirmation]);
  const [loadError, setLoadError] = useState(false);
  const [removedError, setRemovedError] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadError(false);
    setRemovedError(false);
    request(base + "/members").then(current => {
      if (active) setMembers(current.members);
    }).catch(() => { if (active) setLoadError(true); });
    if (owner) request(base + "/removed-members").then(former => {
      if (active) setRemoved(former.members);
    }).catch(() => { if (active) setRemovedError(true); });
    return () => { active = false; };
  }, [base, owner, revision, reload]);

  const me = members?.find(m => m.id === userId);
  const canRemove = (m: Member) => m.id !== userId && m.role !== "owner" &&
    (me?.role === "owner" || (me?.role === "moderator" && m.role === "member"));

  async function change(method: "DELETE" | "PUT", path: string, message: string, body?: unknown, apply?: () => void) {
    if (busy) return;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      await request(base + path, method, body);
      apply?.();
      setConfirmation(null);
      setNotice(message);
      setReload(v => v + 1);
      onChanged();
    } catch (e) { setActionError(errorText(e)); }
    finally { setBusy(false); }
  }

  function confirm() {
    if (!confirmation) return;
    const {type, person} = confirmation;
    const id = encodeURIComponent(person.id);
    if (type === "remove") {
      void change("DELETE", "/members/" + id, pt ? "Membro removido." : "Member removed.", undefined,
        () => setMembers(old => old?.filter(m => m.id !== person.id) ?? null));
    } else {
      void change("DELETE", "/removed-members/" + id, pt ? "Novo convite liberado." : "New invitations enabled.", undefined,
        () => setRemoved(old => old.filter(m => m.id !== person.id)));
    }
  }

  return <Modal open onOpenChange={open => { if (!open && !busy) onClose(); }}
    onEscapeKeyDown={event => { if (actionsFor) { event.preventDefault(); setActionsFor(null); } }}
    title={confirmation
      ? (confirmation.type === "remove" ? (pt ? "Remover membro?" : "Remove member?") : (pt ? "Permitir novo convite?" : "Allow a new invitation?"))
      : (pt ? "Membros" : "Members")}
    description={confirmation ? displayName(confirmation.person.name) : name} closeLabel={pt ? "Fechar" : "Close"}>
    {confirmation ? <>
      <p className="delete-group-warning">{confirmation.type === "remove"
        ? (pt ? "A pessoa perderá o acesso ao grupo, mas as mensagens dela serão mantidas. Só o criador pode liberar um novo convite." : "This person will lose access, but their messages will be kept. Only the group creator can allow a new invitation.")
        : (pt ? "A pessoa poderá entrar novamente por convite. Ela não será adicionada agora." : "This person can join again with an invitation. They won't be added now.")}</p>
      <div className="form-footer">
        <Button ref={cancelRef} variant="outline" disabled={busy} onClick={() => {setConfirmation(null); setActionError("");}}>{pt ? "Cancelar" : "Cancel"}</Button>
        <Button variant={confirmation.type === "remove" ? "danger" : "default"} busy={busy} onClick={confirm}>
          {confirmation.type === "remove" ? (pt ? "Remover" : "Remove") : (pt ? "Permitir" : "Allow")}
        </Button>
      </div>
    </> : <>
      {loadError && <p role="alert" className="form-error">
        {pt ? "Não foi possível carregar os membros." : "Couldn't load group members."}{" "}
        <Button variant="outline" onClick={() => setReload(v => v + 1)}>{pt ? "Tentar novamente" : "Retry"}</Button>
      </p>}
      {!members && !loadError && <LoaderCircle className="spin" role="status" aria-label={pt ? "Carregando" : "Loading"}/>}
      <ul className="mb-3 grid gap-2" aria-label={pt ? "Membros ativos" : "Active members"}>
        {members?.map(m => {
          const personName = displayName(m.name);
          const roleAction = me?.role === "owner" && m.id !== userId && (m.role === "member" || m.role === "moderator");
          const removeAction = canRemove(m);
          const expanded = actionsFor === m.id;
          const menuId = actionsId + "-" + encodeURIComponent(m.id);
          const label = (pt ? "Ações de " : "Actions for ") + personName;
          return <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2">
          <div className="flex min-w-28 flex-1 items-center gap-2">
            <Avatar small image={m.image} name={personName}/>
            <div className="grid min-w-0">
              <button type="button" className="profile-name-link truncate text-left" onClick={() => onProfile(m)}>
                {personName}{m.id === userId && <small> · {pt ? "Você" : "You"}</small>}
              </button>
              {(m.role === "owner" || m.role === "moderator") && <small className="text-muted-foreground">{m.role === "owner" ? (pt ? "Criador" : "Creator") : (pt ? "Moderador" : "Moderator")}</small>}
            </div>
          </div>
          {(roleAction || removeAction) && <>
            <Button type="button" variant="ghost" className="size-11 shrink-0 justify-center rounded-lg p-0"
              disabled={busy || loadError} aria-label={label} aria-haspopup="menu" aria-expanded={expanded} aria-controls={expanded ? menuId : undefined}
              onClick={event => { actionsAnchor.current = event.currentTarget; setActionsFor(expanded ? null : m.id); }}><Ellipsis size={22} aria-hidden="true"/></Button>
            {expanded && <AnchoredMenu open withinDialog id={menuId} anchor={actionsAnchor} label={label} onClose={() => setActionsFor(null)}>
              {roleAction && <button type="button" role="menuitem" disabled={busy || loadError}
                onClick={() => {
                  const role = m.role === "moderator" ? "member" : "moderator";
                  setActionsFor(null);
                  void change("PUT", "/members/" + encodeURIComponent(m.id) + "/role", pt ? "Função atualizada." : "Role updated.", {role},
                    () => setMembers(old => old?.map(row => row.id === m.id ? {...row, role} : row) ?? null));
                }}>
                {m.role === "moderator" ? <ShieldMinus size={18} aria-hidden="true"/> : <ShieldPlus size={18} aria-hidden="true"/>}
                {m.role === "moderator" ? (pt ? "Retirar função de moderador" : "Revoke moderator role") : (pt ? "Tornar moderador" : "Make moderator")}
              </button>}
              {removeAction && <button type="button" role="menuitem" className="text-destructive" disabled={busy || loadError}
                onClick={() => {setActionsFor(null); setActionError(""); setConfirmation({type: "remove", person: m});}}>
                <UserMinus size={18} aria-hidden="true"/>{pt ? "Remover do grupo" : "Remove from group"}
              </button>}
            </AnchoredMenu>}
          </>}
        </li>})}
      </ul>
      {owner && removedError && <p role="alert" className="form-error">
        {pt ? "Não foi possível carregar os membros removidos." : "Couldn't load removed members."}{" "}
        <Button variant="outline" onClick={() => setReload(v => v + 1)}>{pt ? "Tentar novamente" : "Retry"}</Button>
      </p>}
      {owner && !removedError && removed.length > 0 && <section className="mb-3" aria-label={pt ? "Membros removidos" : "Removed members"}>
        <h3 className="mb-2 text-sm font-medium">{pt ? "Membros removidos" : "Removed members"}</h3>
        <ul className="grid gap-2">{removed.map(m => <li key={m.id} className="flex flex-wrap items-center justify-between gap-2">
          <span>{displayName(m.name)}</span>
          <Button variant="outline" className="min-h-11" disabled={busy || loadError} onClick={() => {setActionError(""); setConfirmation({type: "allow", person: m});}}>
            {pt ? "Permitir novo convite" : "Allow new invitation"}
          </Button>
        </li>)}</ul>
      </section>}
      <Button className="full-width" variant="outline" disabled={busy} onClick={onInvite}>{pt ? "Convidar" : "Invite"}</Button>
    </>}
    {actionError && <p role="alert" className="form-error">{actionError}</p>}
    {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
  </Modal>;
}
