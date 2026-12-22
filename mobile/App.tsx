import { StatusBar } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AssistantScreen } from "./src/screens/AssistantScreen";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <AssistantScreen />
    </SafeAreaProvider>
  );
}
