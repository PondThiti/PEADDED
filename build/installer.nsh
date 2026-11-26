!macro customUnInstall
  ; Clean up optional Windows Explorer context menu entries created by PEADDED
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.mcpack\shell\PEADDED"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.mcaddon\shell\PEADDED"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.mcworld\shell\PEADDED"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.mctemplate\shell\PEADDED"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.zip\shell\PEADDED"
!macroend
