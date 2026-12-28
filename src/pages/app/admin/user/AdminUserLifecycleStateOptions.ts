export const USER_STATE_OPTIONS = [
  {
    value: 'active',
    labelKey: 'admin.user.lifecycle.state.active',
    descriptionKey: 'admin.user.lifecycle.state.active.description',
  },
  {
    value: 'suspended',
    labelKey: 'admin.user.lifecycle.state.suspended',
    descriptionKey: 'admin.user.lifecycle.state.suspended.description',
  },
  {
    value: 'soft_delete',
    labelKey: 'admin.user.lifecycle.state.soft_delete',
    descriptionKey: 'admin.user.lifecycle.state.soft_delete.description',
  },
  {
    value: 'hard_delete',
    labelKey: 'admin.user.lifecycle.state.hard_delete',
    descriptionKey: 'admin.user.lifecycle.state.hard_delete.description',
  },
  {
    value: 'deleted',
    labelKey: 'admin.user.lifecycle.state.deleted',
    descriptionKey: 'admin.user.lifecycle.state.deleted.description',
    disabled: true,
  },
] as const;
