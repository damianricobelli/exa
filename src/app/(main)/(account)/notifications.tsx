import React from "react";

import Notifications from "../../../components/settings/notifications";
import SettingsFrame from "../../../components/settings/settings-frame";

export default function NotificationsRoute() {
  return (
    <SettingsFrame section="notifications">
      <Notifications />
    </SettingsFrame>
  );
}
