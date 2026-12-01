// What the phone apps (Capacitor) do differently from a browser.
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

/** Opens the phone's share sheet with the note's file ("Save to Files", Mail…). */
export async function shareFromApp(file: File, title: string) {
  const { uri } = await Filesystem.writeFile({
    path: file.name,
    data: await file.text(),
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  await Share.share({ title, files: [uri] });
}
