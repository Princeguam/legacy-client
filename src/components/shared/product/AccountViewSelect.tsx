import { ACCOUNT_VIEWS } from '@/constants/strings'
import type { AccountView } from '@/types/workspace'
import { FormField } from '@/components/shared/form-field/form-field'
import { NativeSelect } from '@/components/shared/ui/native-select'

export function AccountViewSelect({ label, name, value, onChange }: {
    label: string
    name: string
    value: AccountView
    onChange: (value: AccountView) => void
}) {
    return <FormField label={label}>
        {props => <NativeSelect {...props} name={name} value={value}
            onChange={event => onChange(event.target.value === ACCOUNT_VIEWS.system ? ACCOUNT_VIEWS.system : ACCOUNT_VIEWS.personal)}>
            <option value={ACCOUNT_VIEWS.personal}>Personal</option>
            <option value={ACCOUNT_VIEWS.system}>System-wide</option>
        </NativeSelect>}
    </FormField>
}
