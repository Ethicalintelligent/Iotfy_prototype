// Support Centre help content and contact channels, word for word from the approved design
// (SUPPORT_CENTRE_STANDALONE.html › "Support Centre screen"). Help articles are product text,
// not demo activity. The channels have no settings table yet, so they say "Not configured".

export interface HelpTopic {
  id: string;
  icon: string;
  title: string;
  desc: string;
  faqs: [string, string][];
}

export const TOPICS: HelpTopic[] = [
  {
    id: 'gps',
    icon: 'gps',
    title: 'GPS Tracking Issues',
    desc: 'Location not updating, wrong position or gaps in the route.',
    faqs: [
      [
        'Why is my vehicle’s location not updating?',
        'Check the last-updated time on the vehicle card. An old timestamp usually means the device has lost GPS or GSM signal, which is common in basements, tunnels and covered parking. The location refreshes automatically once the signal returns. If it stays stale after the vehicle is back in the open, raise a ticket with the vehicle number.',
      ],
      [
        'Why does the vehicle appear in the wrong place on the map?',
        'Near tall buildings or under heavy cover, GPS readings can drift. Open Live Monitoring and watch a few updates. If the position settles, no action is needed. If it is consistently off, the antenna may be obstructed and a technician visit may be required.',
      ],
      [
        'Why does Track Playback show gaps in the route?',
        'Gaps appear when the device could not send data for a period, for example in low-coverage areas or when the vehicle battery was disconnected. Stored points are uploaded when coverage returns, so check again later before reporting.',
      ],
    ],
  },
  {
    id: 'device',
    icon: 'signal',
    title: 'Vehicle Device Connectivity',
    desc: 'No transmission, offline devices and signal strength.',
    faqs: [
      [
        'What does “No Transmission” mean?',
        'The device has not sent any data within the expected interval. Common causes are poor GSM coverage, an expired or inactive SIM, or the device losing power. Check the GSM and external power indicators on the vehicle card first.',
      ],
      [
        'How do I check a device’s GPS and GSM signal?',
        'Flip the vehicle card in Grid View using the Sensors button. The back of the card lists GPS, GSM, internal battery and external power status for the device.',
      ],
      [
        'The device went offline after a battery change. What should I do?',
        'Most devices reconnect on their own within a few minutes after power is restored. If the device stays offline, create a ticket under Vehicle / Device Issue and include the vehicle number and the time the battery was changed.',
      ],
    ],
  },
  {
    id: 'alerts',
    icon: 'bell',
    title: 'Vehicle Status and Alerts',
    desc: 'Status colours, overspeed, idle and alert notifications.',
    faqs: [
      [
        'What do the vehicle status colours mean?',
        'Running, Stopped, Idle, No Transmission, Overspeed, Towed and Yet to Transmit each have their own colour. The same colours are used in Grid View, Map View and the Dashboard, so a vehicle looks the same everywhere.',
      ],
      [
        'How do I change which alerts I receive?',
        'Alert preferences are managed in the Alerts module. Choose the alert types you want and the vehicles they apply to. Some alert types may be controlled by your administrator.',
      ],
      [
        'Why did I receive an overspeed alert?',
        'An overspeed alert is raised when the vehicle exceeds the speed limit configured for it. Open the alert to see the recorded speed, time and location, then use Track Playback to review the trip.',
      ],
    ],
  },
  {
    id: 'reports',
    icon: 'chart',
    title: 'Reports and History',
    desc: 'Exporting reports, track history and data differences.',
    faqs: [
      [
        'How do I export a report?',
        'Open Reports, choose the report type, vehicles and date range, then use the export option to download it as Excel or PDF.',
      ],
      [
        'How far back can I view track history?',
        'The available history depends on your organisation’s plan. Track Playback shows the date range you are allowed to select.',
      ],
      [
        'Why do report totals differ from the odometer?',
        'Reports calculate distance from recorded GPS points, while the odometer may come from the vehicle itself. Gaps in transmission or GPS drift can cause small differences between the two.',
      ],
    ],
  },
  {
    id: 'install',
    icon: 'wrench',
    title: 'Device Installation and Configuration',
    desc: 'Installation visits, sensors and device settings.',
    faqs: [
      [
        'How do I request a device installation?',
        'Create a support ticket and choose Installation / Visit Request. Add the vehicle details and a preferred time, and our team will confirm a visit in the ticket.',
      ],
      [
        'How do I configure sensors for a vehicle?',
        'Sensors are set up per vehicle in the Manage module. If a sensor you need is not listed, raise a ticket so the team can check device compatibility.',
      ],
      [
        'How do I reschedule a technician visit?',
        'Open the ticket with the scheduled visit in Ticket Management and use Request Reschedule. You will be notified in the ticket once the new time is confirmed.',
      ],
    ],
  },
  {
    id: 'fleet',
    icon: 'truck',
    title: 'Fleet Management',
    desc: 'Vehicles, operators, groups and access.',
    faqs: [
      [
        'How do I add a new vehicle?',
        'Go to Manage and add the vehicle with its registration details and device. If you need a new device fitted as well, raise an Installation / Visit Request ticket.',
      ],
      [
        'How do I assign an operator to a vehicle?',
        'In Manage, open the vehicle and select an operator. The operator’s name then appears on the vehicle card in Grid View.',
      ],
      [
        'How do I group vehicles?',
        'Create a group in Manage and add vehicles to it. Groups can then be used as filters across Grid View, Map View and Reports.',
      ],
    ],
  },
];

export type ChannelId = 'call' | 'chat' | 'email';

export interface Channel {
  icon: string;
  title: string;
  desc: string;
  sub: string;
  button: string;
  action: string;
  rows: [string, string][];
  note: string;
}

export const CHANNELS: Record<ChannelId, Channel> = {
  call: {
    icon: 'phone',
    title: 'Call Support',
    desc: 'Reach our team for urgent issues',
    sub: 'For urgent VTS issues',
    button: 'Call Support',
    action: 'Call now',
    rows: [
      ['Support number', 'Not configured'],
      ['Operating hours', 'Not configured'],
    ],
    note: 'Your administrator sets the support phone number and operating hours in Support settings. They appear here once configured.',
  },
  chat: {
    icon: 'chat',
    title: 'Live Chat',
    desc: 'Message the support team directly',
    sub: 'Message the support team directly',
    button: 'Start Chat',
    action: 'Start chat',
    rows: [
      ['Chat provider', 'Not connected'],
      ['Availability', 'Not configured'],
    ],
    note: 'Live chat needs a chat integration to be connected by your administrator. Until then, create a ticket and the team will reply in the ticket thread.',
  },
  email: {
    icon: 'mail',
    title: 'Email Support',
    desc: 'Send detailed queries and files',
    sub: 'Send detailed queries and technical information',
    button: 'Email Support',
    action: 'Compose email',
    rows: [
      ['Support email', 'Not configured'],
      ['Response time', 'Not configured'],
    ],
    note: 'Your administrator sets the support email address in Support settings. Include the vehicle number and screenshots for faster help.',
  },
};
