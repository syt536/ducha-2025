import { Select } from 'antd'
import type { SelectProps } from 'antd'
import { ROLE_LABELS, getAssignableRoles, type UserRole } from '@minyisuqiu/shared'
import { useAuthStore } from '../../../stores/auth.store'

type RoleSelectProps = Omit<SelectProps<UserRole>, 'options' | 'mode'> & {
  availableRoles?: UserRole[]
}

const RoleSelect: React.FC<RoleSelectProps> = ({ availableRoles, ...props }) => {
  const currentRole = useAuthStore((state) => state.user?.role)
  const roles =
    availableRoles && availableRoles.length > 0
      ? availableRoles
      : currentRole
        ? getAssignableRoles(currentRole)
        : []

  const options = roles.map((role) => ({
    label: ROLE_LABELS[role] ?? role,
    value: role,
  }))

  return (
    <Select
      {...props}
      options={options}
      placeholder={props.placeholder ?? '请选择角色'}
      showSearch
      optionFilterProp="label"
    />
  )
}

export default RoleSelect
