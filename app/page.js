import MarvelApp from "./_components/marvel-app";
import data from "./_lib/marvels.json";

export default function Home() {
  return <MarvelApp data={data} />;
}
