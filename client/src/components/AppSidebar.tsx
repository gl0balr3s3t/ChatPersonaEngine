import { useLocation, Link } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  Bot,
  MessageSquare,
  Brain,
  Settings,
  Key,
  Activity,
  Tv,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const menuItems = [
  {
    group: "Overview",
    items: [
      { title: "Dashboard", path: "/", icon: LayoutDashboard },
      { title: "Live Chat", path: "/chat", icon: MessageSquare, badge: "Live" },
    ],
  },
  {
    group: "Bot Management",
    items: [
      { title: "All Bots", path: "/bots", icon: Bot },
      { title: "Personalities", path: "/personalities", icon: Activity },
      { title: "Memory", path: "/memory", icon: Brain },
    ],
  },
  {
    group: "Configuration",
    items: [
      { title: "Stream Context", path: "/stream", icon: Tv },
      { title: "Credentials", path: "/credentials", icon: Key },
      { title: "Settings", path: "/settings", icon: Settings },
    ],
  },
];

export function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-md bg-primary flex items-center justify-center">
            <Bot className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-semibold text-sm">Bot Manager</h1>
            <p className="text-xs text-muted-foreground">5 Bots Active</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {menuItems.map((group) => (
          <SidebarGroup key={group.group}>
            <SidebarGroupLabel>{group.group}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      asChild
                      isActive={location === item.path}
                    >
                      <Link href={item.path} data-testid={`nav-${item.title.toLowerCase().replace(" ", "-")}`}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                        {item.badge && (
                          <Badge
                            variant="destructive"
                            className="ml-auto text-xs h-5"
                          >
                            {item.badge}
                          </Badge>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-3 border-t border-sidebar-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="h-2 w-2 rounded-full bg-status-online animate-pulse" />
          <span>All systems operational</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
