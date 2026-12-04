// Partner Users: the partner's sign-in accounts (core.app_user, dealer_id), through the shared
// SignInAccounts list (add saves at once, sign-in details to send). The sign-in email is the
// Login ID. Last Login comes from the partner activity log; a new user is logged there too.
// Demo: any password works.
import { StatusChip } from '@iotify/ui';
import { useSaveRecord, type DealersRow } from '@iotify/data';
import { APPS, SignInAccounts } from '@iotify/auth';
import { shortDateTime } from '../product-tree/stats';
import { usePartnerLog } from './activity';
import { cap } from './CompaniesTab';
import type { PartnerData } from './data';

/** Roles a partner's people can get (core.roles, level Dealer). */
const ROLES = ['Dealer Admin'];

export function UsersTab({ dealer, data }: { dealer: DealersRow; data: PartnerData }) {
  const log = usePartnerLog();
  const save = useSaveRecord();
  return (
    <section className="ak-section">
      <SignInAccounts
        level="Dealer"
        account={dealer}
        roleNames={ROLES}
        title="Partner Users"
        intro={`People of this partner who sign in to the ${APPS.partner.name}. Their sign-in email is their Login ID. Demo: any password works.`}
        emptyText="No one can sign in for this partner yet. Add a Partner Admin so they can use the Partner Portal."
        addLabel="Add Partner User"
        extraColumns={[
          {
            header: 'Account Status',
            cell: (u) => <StatusChip status={cap(u.status ?? 'ACTIVE')} />,
          },
          {
            header: 'Last Login',
            cell: (u) => {
              const t = data.lastLogin(dealer.id, u.id);
              return t ? shortDateTime(t) : <span className="ui-muted">Not recorded yet</span>;
            },
          },
        ]}
        onAccountAdded={(u) =>
          save.mutate(
            'partner_activity',
            log(dealer.id, [
              {
                action: 'Partner user created',
                description: `${u.name} (${u.email})`,
                ref_table: 'app_user',
                ref_id: u.id != null ? String(u.id) : null,
              },
            ])[0]!,
          )
        }
      />
    </section>
  );
}
