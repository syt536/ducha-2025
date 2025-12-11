import { act, fireEvent, render, screen } from '@testing-library/react'
import RoleSelect from './RoleSelect'
import { ROLE_LABELS, UserRole } from '@minyisuqiu/shared'
import { useAuthStore } from '../../../stores/auth.store'

describe('RoleSelect', () => {
  afterEach(() => {
    useAuthStore.setState({ user: null })
  })

  it('renders provided role options with labels', async () => {
    await act(async () => {
      render(<RoleSelect availableRoles={[UserRole.CITY_OPERATOR, UserRole.DISTRICT_HANDLER]} />)
    })

    await act(async () => {
      fireEvent.mouseDown(screen.getByRole('combobox'))
    })

    expect(screen.getByText(ROLE_LABELS[UserRole.CITY_OPERATOR])).toBeInTheDocument()
    expect(screen.getByText(ROLE_LABELS[UserRole.DISTRICT_HANDLER])).toBeInTheDocument()
  })

  it('falls back to assignable roles based on current user role', async () => {
    useAuthStore.setState({
      user: {
        userId: 'user-1',
        organizationId: 'org-1',
        role: UserRole.CITY_ADMIN,
      },
    })

    await act(async () => {
      render(<RoleSelect />)
    })

    await act(async () => {
      fireEvent.mouseDown(screen.getByRole('combobox'))
    })

    expect(screen.getByText(ROLE_LABELS[UserRole.CITY_OPERATOR])).toBeInTheDocument()
    expect(screen.getByText(ROLE_LABELS[UserRole.DISTRICT_ADMIN])).toBeInTheDocument()
  })
})
